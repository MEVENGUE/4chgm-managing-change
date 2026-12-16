from typing import List, Literal, Optional

from pydantic import BaseModel, StrictBool

from app.services.ai_copilot import EngineContext


class ChatAttachmentPayload(BaseModel):
    title: str
    content: str
    fileName: Optional[str] = None


class CopilotChatRequest(BaseModel):
    prompt: str
    threadId: Optional[str] = None
    context: Optional[EngineContext] = None
    consentAccepted: StrictBool = False
    attachments: List[ChatAttachmentPayload] = []


class DocumentChatRequest(BaseModel):
    title: str
    content: str
    threadId: Optional[str] = None
    context: Optional[EngineContext] = None
    consentAccepted: StrictBool = False


class Citation(BaseModel):
    sourceId: str
    title: str
    snippet: str
    score: float


class AiAction(BaseModel):
    id: str
    label: str
    kind: Literal["navigate", "generate", "open"] = "navigate"
    payload: str


class CopilotChatResponse(BaseModel):
    content: str
    threadId: str
    messageId: str
    citations: List[Citation] = []
    actions: List[AiAction] = []
    contextUsed: List[str] = []
    model: Optional[str] = None
    mock: bool = False


class ThreadMessageResponse(BaseModel):
    id: str
    role: str
    content: str
    citations: list = []
    createdAt: str


class ThreadResponse(BaseModel):
    id: str
    title: str
    createdAt: str
    updatedAt: str
    messages: List[ThreadMessageResponse]
