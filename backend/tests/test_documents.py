"""Exercise upload, summaries and deletion without files, brokers or network."""

from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import AuditLog, Document, DocumentChunk, DocumentUpload
from app.services.storage import DATABASE_UPLOAD, delete_upload
from app.workers.tasks import process_document, process_document_sync


class DocumentTests(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.sessions = sessionmaker(bind=engine, autoflush=False)

        def session():
            with self.sessions() as db:
                yield db

        self.addCleanup(setattr, app, "dependency_overrides", app.dependency_overrides.copy())
        app.dependency_overrides[get_db] = session
        self.client = TestClient(app, base_url="https://testserver/api/v1/")
        self.addCleanup(self.client.close)
        self.owner = self.account("lea")
        self.org = self.owner["organizationId"]
        self.workspace = self.owner["workspaceId"]
        self.user_id = self.owner["user"]["id"]
        self.key = f"{self.org}/{self.workspace}/{self.user_id}/doc.txt"
        self.url = f"r2://private/{self.key}"
        self.storage_settings = self.enterContext(patch("app.services.storage.settings"))
        self.storage_settings.r2_enabled = True
        self.store = self.enterContext(patch(
            "app.api.v1.documents.storage.upload_file", return_value=(self.key, self.url),
        ))
        self.enqueue = self.enterContext(patch("app.api.v1.documents.enqueue_document_processing"))
        self.delete_file = self.enterContext(patch("app.api.v1.documents.storage.delete_upload"))
        self.parse = self.enterContext(patch("app.workers.tasks.process_document_sync"))
        self.retrieve = self.enterContext(patch("app.api.v1.documents.hybrid_retrieve", return_value=[]))

    def account(self, name, role=None):
        email = f"{name}@example.com"
        data = {"email": email, "password": "a temporary test passphrase", "firstName": name, "lastName": "Martin"}
        if role:
            invitation = self.client.post("team/invitations", headers=self.headers(), json={"email": email, "role": role})
            self.assertEqual(invitation.status_code, 201, invitation.text)
            data["invitationToken"] = invitation.json()["token"]
        response = self.client.post("auth/register", json=data)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def headers(self, actor=None):
        return {"Authorization": "Bearer " + (actor or self.owner)["token"]}

    def upload(self, consent="true", *, actor=None, name="budget.txt", body=b"Projet Atlas"):
        data = {"consentAccepted": consent} if consent is not None else {}
        return self.client.post(
            "documents/upload", headers=self.headers(actor), data=data, files={"file": (name, body, "text/plain")},
        )

    def uploaded_id(self):
        response = self.upload()
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["id"]

    def test_consent_required_before_storage_or_processing(self):
        for consent in (None, "false", "1", "yes"):
            with self.subTest(consent=consent):
                res = self.upload(consent)
                self.assertEqual(res.status_code, 403, res.text)
        self.assertEqual(self.upload(body=b"").status_code, 422)
        self.assertEqual(self.upload(name="budget.xyz").status_code, 415)
        self.store.assert_not_called()
        self.enqueue.assert_not_called()
        with self.sessions() as db:
            self.assertEqual(db.query(Document).count(), 0)
            self.assertEqual(db.query(AuditLog).filter_by(action="document.upload").count(), 0)

    def test_upload_and_minimal_summary(self):
        doc_id = self.uploaded_id()
        self.store.assert_called_once_with(
            b"Projet Atlas", "budget.txt", bucket_type="uploads", organization_id=self.org,
            workspace_id=self.workspace, user_id=self.user_id, content_type="text/plain",
        )
        self.enqueue.assert_called_once_with(doc_id)
        with self.sessions() as db:
            doc = db.get(Document, doc_id)
            self.assertIsNone(db.get(DocumentUpload, doc_id))
            self.assertEqual(doc.storage_key, self.key)
            self.assertEqual(doc.workspace_id, self.workspace)
            self.assertEqual(db.query(AuditLog).filter_by(action="document.upload").one().user_id, self.user_id)
            doc.extracted_text = "note privée"
            doc.metadata_ = {"size_bytes": 12, "error": "Internal exception containing a secret"}
            doc.status = "failed"
            db.commit()
        res = self.client.get("documents?summary=true", headers=self.headers())
        self.assertEqual(res.status_code, 200, res.text)
        self.assertEqual(len(res.json()), 1)
        item = res.json()[0]
        self.assertEqual(set(item), {"id", "file_name", "source_type", "created_at", "status", "metadata"})
        self.assertEqual(item["id"], doc_id)
        self.assertEqual(item["metadata"], {"error": "parse_failed"})
        self.assertEqual(item["status"], "failed")
        self.assertNotIn("secret", res.text)
        full = self.client.get("documents", headers=self.headers()).json()[0]
        self.assertEqual(full["extracted_text"], "note privée")
        self.assertNotIn(self.key, str(full))

    def test_database_upload_is_durable_across_sessions_and_r2_configuration_changes(self):
        self.storage_settings.r2_enabled = False
        editor = self.account("anne", "editor")
        # Run the actual worker with a separate Session after the route commits.
        self.enterContext(patch("app.workers.tasks.SessionLocal", self.sessions))
        self.enterContext(patch("app.workers.tasks.embeddings.generate_embeddings", return_value=[[0.4]]))
        self.parse.side_effect = process_document_sync
        self.enqueue.side_effect = process_document.run
        response = self.upload(actor=editor, body=b"Rapport du projet")
        self.assertEqual(response.status_code, 201, response.text)
        self.assertEqual(response.json()["status"], "indexed")
        self.assertEqual(response.json()["storage_url"], "")
        self.assertNotIn(DATABASE_UPLOAD, response.text)
        doc_id = response.json()["id"]
        path = f"documents/{doc_id}"
        with self.sessions() as db:
            self.assertEqual(db.get(DocumentUpload, doc_id).content, b"Rapport du projet")
            doc = db.get(Document, doc_id)
            self.assertEqual(doc.storage_url, DATABASE_UPLOAD)
            self.assertEqual(doc.user_id, editor["user"]["id"])
            self.assertEqual(doc.extracted_text, "Rapport du projet")
            self.assertEqual(db.query(DocumentChunk).filter_by(document_id=doc_id).count(), 1)

        self.storage_settings.r2_enabled = True
        foreign = self.headers(self.account("other"))
        viewer = self.headers(self.account("lisa", "viewer"))
        self.assertEqual(self.client.delete(path, headers=foreign).status_code, 404)
        self.assertEqual(self.client.delete(path, headers=viewer).status_code, 403)
        with patch("app.services.storage.read_upload") as external_read:
            parsed = self.client.post(path + "/parse", headers=self.headers(), data={"consentAccepted": "true"})
            self.assertEqual(parsed.json()["status"], "indexed", parsed.text)
            external_read.assert_not_called()
        self.assertEqual(self.client.delete(path, headers=self.headers(editor)).status_code, 204)
        self.store.assert_not_called()
        self.delete_file.assert_not_called()
        with self.sessions() as db:
            self.assertIsNone(db.get(DocumentUpload, doc_id))
            self.assertIsNone(db.get(Document, doc_id))
            self.assertEqual(db.query(DocumentChunk).count(), 0)
            self.assertEqual(db.query(AuditLog).filter_by(action="document.delete").count(), 1)

    def test_upload_limit_applies_before_storage(self):
        content = b"x" * (4 * 1024 * 1024)
        for enabled in (True, False):
            self.storage_settings.r2_enabled = enabled
            self.assertEqual(self.upload(body=content + b"x").status_code, 413)
        self.enqueue.assert_not_called()
        self.store.assert_not_called()
        self.storage_settings.r2_enabled = False
        result = self.upload(body=content)
        self.assertEqual(result.status_code, 201, result.text)
        with self.sessions() as db:
            self.assertEqual(db.query(DocumentUpload).one().content, content)

    def test_original_metadata_and_audit_roll_back_together(self):
        self.storage_settings.r2_enabled = False

        def fail(*args):
            raise RuntimeError("Simulated database error")

        event.listen(DocumentUpload, "after_insert", fail)
        try:
            self.assertEqual(self.upload().status_code, 503)
        finally:
            event.remove(DocumentUpload, "after_insert", fail)
        self.enqueue.assert_not_called()
        with self.sessions() as db:
            self.assertEqual(db.query(Document).count(), 0)
            self.assertEqual(db.query(DocumentUpload).count(), 0)
            self.assertEqual(db.query(AuditLog).filter_by(action="document.upload").count(), 0)

        doc_id = self.uploaded_id()
        event.listen(Document, "after_delete", fail)
        try:
            self.assertEqual(self.client.delete(f"documents/{doc_id}", headers=self.headers()).status_code, 503)
        finally:
            event.remove(Document, "after_delete", fail)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Document, doc_id))
            self.assertEqual(db.get(DocumentUpload, doc_id).content, b"Projet Atlas")
            self.assertEqual(db.query(AuditLog).filter_by(action="document.delete").count(), 0)

    def test_existing_local_document_can_still_be_processed_and_deleted(self):
        self.storage_settings.r2_enabled = False
        self.parse.side_effect = process_document_sync
        self.delete_file.side_effect = delete_upload
        self.enterContext(patch("app.workers.tasks.embeddings.generate_embeddings", return_value=[]))
        with self.sessions() as db:
            doc = Document(workspace_id=self.workspace, user_id=self.user_id, file_name="ancien.txt",
                           file_type="txt", storage_key=self.key, storage_url="file:///old/doc.txt")
            db.add(doc)
            db.commit()
            path = f"documents/{doc.id}"
        with patch("app.services.storage._local_path") as local_path:
            local_path.return_value.is_file.return_value = True
            local_path.return_value.read_bytes.return_value = b"Ancien contenu"
            result = self.client.post(path + "/parse", headers=self.headers(), data={"consentAccepted": "true"})
            self.assertEqual(result.json()["extracted_text"], "Ancien contenu")
            self.assertEqual(self.client.delete(path, headers=self.headers()).status_code, 204)
            local_path.return_value.unlink.assert_called_once_with(missing_ok=True)

    def test_search_and_reprocessing_require_fresh_consent(self):
        doc_id = self.uploaded_id()
        path = f"documents/{doc_id}/parse"
        search = "documents/search/semantic"
        self.assertEqual(self.client.post(path, headers=self.headers()).status_code, 403)
        self.assertEqual(self.client.get(search, params={"q": "budget"}, headers=self.headers()).status_code, 403)
        self.parse.assert_not_called()
        self.retrieve.assert_not_called()
        parsed = self.client.post(path, data={"consentAccepted": "true"}, headers=self.headers())
        self.assertEqual(parsed.status_code, 200, parsed.text)
        self.parse.assert_called_once()
        self.assertEqual(self.parse.call_args.args[1], doc_id)
        res = self.client.get(search, params={"q": "budget", "consentAccepted": "true"}, headers=self.headers())
        self.assertEqual(res.status_code, 200, res.text)
        self.retrieve.assert_called_once()
        self.assertEqual(self.retrieve.call_args.args[1], self.workspace)

    def test_workspace_isolation_and_read_only_members(self):
        doc_id = self.uploaded_id()
        path = f"documents/{doc_id}"
        foreign = self.headers(self.account("alex"))
        self.assertEqual(self.client.get("documents").status_code, 401)
        for route in ("documents", "documents?summary=true"):
            self.assertEqual(self.client.get(route, headers=foreign).json(), [])
        self.assertEqual(self.client.get(path, headers=foreign).status_code, 404)
        self.assertEqual(self.client.delete(path, headers=foreign).status_code, 404)
        self.assertEqual(self.client.post(path + "/parse", headers=foreign, data={"consentAccepted": "true"}).status_code, 404)
        self.parse.assert_not_called()
        viewer = self.account("lisa", "viewer")
        self.assertEqual(self.client.get(path, headers=self.headers(viewer)).status_code, 200)
        self.assertEqual(self.client.delete(path, headers=self.headers(viewer)).status_code, 403)
        self.assertEqual(self.upload(actor=viewer).status_code, 403)
        self.delete_file.assert_not_called()
        self.store.assert_called_once()
        self.enqueue.assert_called_once_with(doc_id)

    def test_storage_failure_rolls_back_deletion_before_successful_retry(self):
        doc_id = self.uploaded_id()
        path = f"documents/{doc_id}"
        with self.sessions() as db:
            db.add(DocumentChunk(document_id=doc_id, chunk_text="Confidentiel"))
            db.commit()
        self.delete_file.side_effect = OSError("storage unavailable")
        self.assertEqual(self.client.delete(path, headers=self.headers()).status_code, 503)
        with self.sessions() as db:
            self.assertIsNotNone(db.get(Document, doc_id))
            self.assertEqual(db.query(DocumentChunk).filter_by(document_id=doc_id).count(), 1)
            self.assertEqual(db.query(AuditLog).filter_by(action="document.delete").count(), 0)
        self.delete_file.reset_mock(side_effect=True)
        editor = self.account("nina", "editor")
        self.assertEqual(self.client.delete(path, headers=self.headers(editor)).status_code, 204)
        self.assertEqual(self.client.delete(path, headers=self.headers(editor)).status_code, 404)
        self.delete_file.assert_called_once_with(self.key, self.url, self.org, self.workspace, self.user_id)
        with self.sessions() as db:
            self.assertIsNone(db.get(Document, doc_id))
            self.assertEqual(db.query(DocumentChunk).filter_by(document_id=doc_id).count(), 0)
            event = db.query(AuditLog).filter_by(action="document.delete").one()
            self.assertEqual(event.user_id, editor["user"]["id"])
            self.assertEqual(event.details["document_id"], doc_id)
