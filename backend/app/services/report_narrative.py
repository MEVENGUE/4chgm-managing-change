"""Local Copilot interpretation of the exact snapshot used by the PDF charts."""

from __future__ import annotations

from decimal import Decimal
from typing import TYPE_CHECKING, Callable

from app.services.report_labels import LANGUAGES

if TYPE_CHECKING:
    from app.services.report_metrics import Snapshot


# Each entry has the same placeholders across all six locales.
_COPY = {
    "empty": (
        "Le portefeuille ne contient aucune initiative. Ajoutez une première initiative pour établir le diagnostic.",
        "The portfolio is empty. Add an initiative to start the assessment.",
        "Das Portfolio ist leer. Fügen Sie eine Initiative hinzu, um die Auswertung zu starten.",
        "当前没有举措。请添加一项举措以开始分析。",
        "施策が登録されていません。最初の施策を追加して分析を開始してください。",
        "В портфеле нет инициатив. Для начала анализа добавьте первую инициативу.",
    ),
    "start": (
        "Renseignez le budget, le responsable, la date cible et les équipes concernées.",
        "Record the budget, owner, target date and affected teams.",
        "Erfassen Sie Budget, Verantwortung, Zieltermin und betroffene Teams.",
        "请填写预算、负责人、目标日期和受影响的团队。",
        "予算、責任者、目標日、対象チームを登録してください。",
        "Укажите бюджет, ответственного, целевую дату и затронутые команды.",
    ),
    "delivery": (
        "L’avancement moyen est de {progress} % sur l’ensemble des initiatives.",
        "Average progress across all initiatives is {progress}%.",
        "Der durchschnittliche Fortschritt aller Initiativen liegt bei {progress} %.",
        "全部举措的平均进度为 {progress}%。",
        "全施策の平均進捗率は {progress}% です。",
        "Средний прогресс по всем инициативам составляет {progress} %.",
    ),
    "no_budget": (
        "Le budget total étant nul, l’écart en pourcentage est indéterminé.",
        "The total budget is zero, so a percentage variance cannot be calculated.",
        "Das Gesamtbudget ist null, daher lässt sich keine prozentuale Abweichung berechnen.",
        "总预算为零，无法计算偏差百分比。",
        "総予算がゼロのため、差異率は算出できません。",
        "Общий бюджет равен нулю, поэтому отклонение в процентах не определено.",
    ),
    "spent_over": (
        "Les dépenses dépassent déjà le budget global de {amount}.",
        "Spending already exceeds the total budget by {amount}.",
        "Die Ausgaben übersteigen das Gesamtbudget bereits um {amount}.",
        "实际支出已超出总预算 {amount}。",
        "支出はすでに総予算を {amount} 上回っています。",
        "Расходы уже превышают общий бюджет на {amount}.",
    ),
    "forecast_over": (
        "Au rythme actuel, le coût final dépasserait le budget global de {amount}.",
        "Spending is within the total budget, but the forecast exceeds it by {amount}.",
        "Die Ausgaben liegen im Gesamtbudget, die Prognose übersteigt es jedoch um {amount}.",
        "当前支出仍在总预算内，但预计最终将超出 {amount}。",
        "現在の支出は総予算内ですが、最終的に {amount} の超過が見込まれます。",
        "Расходы пока в пределах общего бюджета, но прогноз превышает его на {amount}.",
    ),
    "offset": (
        "La projection globale respecte le budget malgré des dépassements déjà constatés sur certaines initiatives.",
        "The portfolio forecast is within budget even though some initiatives are already over budget.",
        "Die Gesamtprognose liegt im Budget, obwohl einzelne Initiativen ihr Budget bereits überschreiten.",
        "预计总成本仍在预算内，但已有个别举措超支。",
        "全体の見通しは予算内ですが、一部の施策ですでに予算超過が生じています。",
        "Прогноз укладывается в общий бюджет, хотя по отдельным инициативам уже есть перерасход.",
    ),
    "within": (
        "Le coût final estimé reste dans les limites du budget global.",
        "Estimated final cost is within the total budget.",
        "Die geschätzten Endkosten liegen im Gesamtbudget.",
        "预计最终成本仍在总预算内。",
        "最終費用の見込みは総予算内です。",
        "Оценка итоговых затрат укладывается в общий бюджет.",
    ),
    "no_finance": (
        "Aucune donnée financière à analyser.",
        "No financial data to analyze.",
        "Für die Analyse liegen keine Finanzdaten vor.",
        "没有可供分析的财务数据。",
        "分析対象の財務データがありません。",
        "Нет финансовых данных для анализа.",
    ),
    "finance": (
        "Les dépenses atteignent {spent} pour un coût final estimé à {projected}.",
        "Spending to date is {spent} against an estimated final cost of {projected}.",
        "Die bisherigen Ausgaben betragen {spent}, die geschätzten Endkosten {projected}.",
        "目前已支出 {spent}，预计最终成本为 {projected}。",
        "支出実績は {spent}、最終費用の見込みは {projected} です。",
        "Фактические расходы составляют {spent}, прогноз итоговых затрат равен {projected}.",
    ),
    "above": (
        "Le plus fort dépassement prévu concerne « {name} », à {amount} au-dessus de son budget.",
        "“{name}” has the largest projected overrun at {amount} above budget.",
        "Bei „{name}“ ist die erwartete Budgetüberschreitung mit {amount} am höchsten.",
        "“{name}”的预计超支额最高，达 {amount}。",
        "予算超過の見込みが最も大きいのは「{name}」で、超過額は {amount} です。",
        "Наибольший ожидаемый перерасход у инициативы «{name}». Превышение составит {amount}.",
    ),
    "below": (
        "Le plus grand écart à la baisse concerne « {name} », à {amount} sous le budget.",
        "“{name}” has the largest projected underspend at {amount} below budget.",
        "Bei „{name}“ liegt die Prognose mit {amount} am deutlichsten unter dem Budget.",
        "“{name}”的预计结余最多，预计低于预算 {amount}。",
        "予算を最も下回る見込みの施策は「{name}」で、差額は {amount} です。",
        "Наибольшее отклонение в меньшую сторону у инициативы «{name}». Прогноз ниже бюджета на {amount}.",
    ),
    "no_open": (
        "Aucune initiative ouverte à évaluer. Les actions d’accompagnement restent suivies après livraison.",
        "There are no open initiatives to assess. Follow-up actions remain tracked after delivery.",
        "Es gibt keine offenen Initiativen zu bewerten. Begleitmaßnahmen werden auch nach Abschluss weiterverfolgt.",
        "目前没有待评估的未完成举措。交付后仍会跟踪配套行动。",
        "評価対象となる進行中の施策はありません。完了後もフォローアップを追跡します。",
        "Нет открытых инициатив для оценки. После завершения работа по сопровождению продолжает отслеживаться.",
    ),
    "risk": (
        "« {name} » présente un risque de {score}/100 pour un avancement de {progress} %.",
        "“{name}” has a risk score of {score}/100 and is {progress}% complete.",
        "„{name}“ erreicht einen Risikowert von {score}/100 bei {progress} % Fortschritt.",
        "“{name}”的风险评分为 {score}/100，当前进度为 {progress}%。",
        "「{name}」のリスクスコアは {score}/100、進捗率は {progress}% です。",
        "У инициативы «{name}» оценка риска составляет {score}/100 при прогрессе {progress} %.",
    ),
    "late": (
        "L’échéance du {date} est dépassée.",
        "The {date} deadline has passed.",
        "Der Termin am {date} ist verstrichen.",
        "已超过截止日期 {date}。",
        "期日の {date} を過ぎています。",
        "Срок исполнения {date} уже прошёл.",
    ),
    "blocked": (
        "Au moins un prérequis reste ouvert. Vérifiez son effet sur la date de livraison.",
        "At least one prerequisite is open. Check its effect on the delivery date.",
        "Mindestens eine Voraussetzung ist offen. Prüfen Sie die Auswirkung auf den Liefertermin.",
        "仍有前置事项未完成，请核实其对交付日期的影响。",
        "未完了の前提条件があります。納期への影響を確認してください。",
        "Есть невыполненные предварительные условия. Проверьте их влияние на срок сдачи.",
    ),
    "undated": (
        "Aucune échéance ne permet de vérifier le respect du calendrier.",
        "There is no due date to check whether delivery is on schedule.",
        "Ohne Zieltermin lässt sich die Termintreue nicht beurteilen.",
        "未设置截止日期，无法确认是否按计划交付。",
        "期日がないため、予定どおりの進行かどうかは判断できません。",
        "Без даты завершения нельзя оценить соблюдение графика.",
    ),
    "due": (
        "La livraison est prévue le {date}.",
        "Delivery is due on {date}.",
        "Die Lieferung ist für den {date} geplant.",
        "计划交付日期为 {date}。",
        "納期は {date} です。",
        "Завершение планируется на {date}.",
    ),
    "no_groups": (
        "Aucun groupe suivi. L’avancement des initiatives ne permet pas de déduire leur adoption.",
        "No groups are tracked. Delivery progress alone cannot establish adoption.",
        "Keine Gruppe wird erfasst. Der Projektfortschritt allein belegt keine Akzeptanz.",
        "尚未跟踪任何群体，无法仅凭交付进度判断采用情况。",
        "対象グループが未登録です。進捗率だけでは定着度は判断できません。",
        "Нет наблюдаемых групп. Прогресс инициатив сам по себе не показывает уровень использования.",
    ),
    "coverage": (
        "Le suivi de l’usage couvre {measured} sur {groups}. {behind}",
        "Group coverage · {measured}/{groups}. Measured groups below target · {behind}.",
        "Nutzungsdaten liegen für {measured}/{groups} Gruppen vor. Davon liegen {behind} unter dem Zielwert.",
        "已收集 {measured}/{groups} 个群体的使用数据，其中 {behind} 个群体未达标。",
        "{groups} グループ中 {measured} グループの利用状況を測定し、うち {behind} グループが目標を下回っています。",
        "Охват групп измерениями составляет {measured}/{groups}. Ниже цели находятся {behind} из измеренных групп.",
    ),
    "unmeasured": (
        "Les groupes sont identifiés, mais aucune mesure d’usage n’est disponible. Le niveau d’adoption reste inconnu.",
        "The groups are identified, but usage has not been measured. Adoption is unknown.",
        "Die Gruppen sind erfasst, doch es fehlen Nutzungsdaten. Die Akzeptanz bleibt unbekannt.",
        "已确定目标群体，但尚未收集使用数据，采用情况未知。",
        "対象グループは登録済みですが、利用実績がないため定着度は不明です。",
        "Группы определены, но измерений использования нет. Степень внедрения неизвестна.",
    ),
    "stale": (
        "Il faut actualiser les relevés de plus de 28 jours ({count}).",
        "Measurements older than 28 days · {count}.",
        "Messungen älter als 28 Tage · {count}.",
        "其中 {count} 项测量距今超过 28 天。",
        "測定から28日を超えたデータは {count} 件です。",
        "Измерения старше 28 дней · {count}.",
    ),
    "actions": (
        "Sur les {open} actions ouvertes, {late} sont en retard.",
        "Overdue actions · {late} of {open} open.",
        "Überfällige Maßnahmen · {late} von {open} offenen.",
        "未完成的 {open} 项行动中，有 {late} 项已逾期。",
        "未完了のアクション {open} 件のうち {late} 件が期限超過です。",
        "Из открытых действий ({open}) просрочено {late}.",
    ),
    "method": (
        "On divise les dépenses par la fraction du travail réalisée. Jusqu’à 5 % d’avancement ou sans dépense, on retient le plus élevé du budget et des dépenses. Après clôture, le coût réel prévaut. Le rythme peut varier.",
        "Estimated cost divides spending by the fraction completed. Up to 5% or with no spending, it uses the higher of budget and spending. Closed initiatives use actual cost. The pace may change.",
        "Kostenprognose = Ausgaben geteilt durch den erreichten Anteil. Bis 5 % oder ohne Ausgaben zählt der höhere Wert aus Budget und Ausgaben. Nach Abschluss zählen die Istkosten. Das Tempo kann sich ändern.",
        "预计成本按已支出金额除以完成比例计算。进度不超过 5% 或尚未支出时，取预算和实际支出中的较高值。已完成的举措使用实际支出。后续进度可能变化。",
        "支出額を進捗割合で割って費用を推計します。進捗が 5% 以下または支出がない場合は予算と支出の高い方、完了後は実績額を使用します。進行ペースは変動し得ます。",
        "Прогноз равен расходам, делённым на долю выполнения. До 5 % включительно или без расходов берётся большее из бюджета и затрат. По завершении учитывается факт. Темп может измениться.",
    ),
    "replan": (
        "Pour « {name} », vérifiez la cause du retard, puis convenez d’une nouvelle date de livraison avec le responsable.",
        "For “{name}”, check why delivery is late and agree a revised date with the owner.",
        "Klären Sie für „{name}“ die Ursache der Verzögerung und vereinbaren Sie mit der zuständigen Person einen neuen Termin.",
        "请查明“{name}”延期的原因，并与负责人商定新的交付日期。",
        "「{name}」の遅延理由を確認し、責任者と新しい納期を決めてください。",
        "Выясните причину задержки по инициативе «{name}» и согласуйте новый срок с ответственным.",
    ),
    "follow_up": (
        "Reprenez le plan d’action de « {name} ». Commencez par l’échéance manquée du {date} et confirmez la prochaine étape.",
        "Review the action plan for “{name}”. Start with the missed {date} deadline and agree the next step.",
        "Prüfen Sie den Maßnahmenplan für „{name}“. Beginnen Sie mit dem verpassten Termin am {date} und klären Sie den nächsten Schritt.",
        "请检查“{name}”的行动计划，从 {date} 逾期的事项开始，确认下一步安排。",
        "「{name}」の行動計画を見直してください。{date} の期限を過ぎた項目から次の手順を確認してください。",
        "Пересмотрите план действий по инициативе «{name}». Начните с пропущенного срока {date} и определите следующий шаг.",
    ),
    "control": (
        "Pour « {name} », rapprochez les dépenses du budget initial et vérifiez les engagements restants.",
        "For “{name}”, reconcile spending against the original budget and check for outstanding commitments.",
        "Prüfen Sie bei „{name}“ gebundene Mittel und Restaufwand vor einer Budgetänderung.",
        "请在调整“{name}”的预算前核对已承诺的支出和剩余工作。",
        "「{name}」の予算を見直す前に、確定費用と残作業を確認してください。",
        "Перед пересмотром бюджета инициативы «{name}» проверьте обязательства и оставшийся объём работ.",
    ),
    "mitigate": (
        "Pour « {name} », choisissez une mesure de réduction du risque et fixez une date pour en vérifier l’effet.",
        "For “{name}”, select a risk mitigation measure and set a date to check its effect.",
        "Wählen Sie für „{name}“ eine Maßnahme zur Risikominderung und einen Termin zur Wirkungskontrolle.",
        "请为“{name}”选定风险缓解措施，并确定评估效果的日期。",
        "「{name}」のリスク軽減策を決め、効果を確認する日を設定してください。",
        "Выберите меру снижения риска по инициативе «{name}» и назначьте дату проверки её результата.",
    ),
    "measure": (
        "Pour « {name} », actualisez les mesures des groupes avant d’ajuster l’accompagnement.",
        "Refresh group usage data for “{name}” before adjusting support.",
        "Aktualisieren Sie die Nutzungsdaten der Gruppen für „{name}“, bevor Sie die Unterstützung anpassen.",
        "请先更新“{name}”各群体的使用数据，再调整支持方案。",
        "「{name}」のグループ別利用状況を再測定し、支援策を見直してください。",
        "Обновите данные об использовании по группам инициативы «{name}», прежде чем менять меры поддержки.",
    ),
    "support": (
        "Pour « {name} », demandez aux groupes sous l’objectif ce qui freine l’usage et mesurez les progrès au prochain relevé.",
        "For “{name}”, ask groups below target about barriers to use and check progress at the next measurement.",
        "Ermitteln Sie bei „{name}“ mit Gruppen unter dem Zielwert Nutzungshürden und prüfen Sie den Fortschritt bei der nächsten Messung.",
        "请与“{name}”未达标的群体一起确定使用障碍，在下次测量时核实改善情况。",
        "「{name}」で目標未達のグループと利用の障害を確認し、次回の測定で改善を確かめてください。",
        "Обсудите с отстающими группами инициативы «{name}» препятствия и проверьте прогресс при следующем измерении.",
    ),
    "schedule": (
        "Pour « {name} », confirmez le responsable, la prochaine échéance et les prérequis encore ouverts.",
        "Confirm the owner, next deadline and any open prerequisites for “{name}”.",
        "Klären Sie für „{name}“ die Verantwortung, den nächsten Termin und offene Voraussetzungen.",
        "请确认“{name}”的负责人、下一截止日期及尚未完成的前置事项。",
        "「{name}」の責任者、次の期日、未完了の前提条件を確認してください。",
        "Уточните ответственного, ближайший срок и невыполненные предварительные условия по инициативе «{name}».",
    ),
    "monitor": (
        "Lors de la prochaine revue, comparez les bénéfices attendus à l’usage observé par les équipes.",
        "At the next review, compare expected benefits with actual usage by the teams.",
        "Vergleichen Sie beim nächsten Termin den erwarteten Nutzen mit der tatsächlichen Nutzung in den Teams.",
        "下次评审时，请将预期收益与团队的实际使用情况进行对照。",
        "次回のレビューで、期待する効果とチームの利用実績を照らし合わせてください。",
        "На следующей встрече сопоставьте ожидаемые выгоды и фактическое использование в командах.",
    ),
}


def _short(title: str) -> str:
    name = " ".join(title.split())
    return name if len(name) <= 42 else name[:41].rstrip() + "…"


def _date(value: str, locale: str) -> str:
    if not value:
        return ""
    year, month, day = value.split("-")
    if locale == "fr":
        return f"{day}/{month}/{year}"
    if locale in ("de", "ru"):
        return f"{day}.{month}.{year}"
    if locale in ("zh", "ja"):
        return f"{year}年{int(month)}月{int(day)}日"
    return value


def narrative(snapshot: Snapshot, locale: str, money: Callable[[Decimal], str]) -> dict[str, str]:
    """Explain a single portfolio snapshot without prompts, attachments or remote calls."""
    language = LANGUAGES.index(locale) if locale in LANGUAGES else LANGUAGES.index("en")

    def say(key, **params):
        return _COPY[key][language].format(**params)

    def join(*sentences):
        return ("" if locale in ("zh", "ja") else " ").join(s for s in sentences if s)

    if not snapshot.total:
        return dict(summary=say("empty"), finance=say("no_finance"), risk=say("no_open"),
                    adoption=say("no_groups"), next=say("start"), method=say("method"))

    rows = snapshot.rows
    gap = snapshot.projected - snapshot.planned
    if not snapshot.planned:
        outlook = say("no_budget")
    elif snapshot.spent > snapshot.planned:
        outlook = say("spent_over", amount=money(snapshot.spent - snapshot.planned))
    elif gap > 0:
        outlook = say("forecast_over", amount=money(gap))
    else:
        outlook = say("offset" if snapshot.over_budget else "within")

    # Show the largest contributor in the same direction as the net gap.
    # Separate overruns and underspends can cancel each other out.
    def variance(row):
        return row.projected - row.planned

    largest = max(rows, key=variance)
    driver = min(rows, key=variance) if gap < 0 else largest
    delta = variance(driver)
    finance = say("finance", spent=money(snapshot.spent), projected=money(snapshot.projected))
    if delta:
        finance = join(finance, say("above" if delta > 0 else "below",
                                    name=_short(driver.title), amount=money(abs(delta))))

    # Prioritize overdue deliveries, then high or declared risks and dependencies.
    def priority(row):
        return row.late, row.risk >= 70 or row.status == "at-risk", row.risk, row.impact, row.blocked

    focus = max((r for r in rows if r.status != "completed"), key=priority, default=None)
    if focus is None:
        risk = say("no_open")
    else:
        reason = "due" if focus.due_date else "undated"
        if focus.late:
            reason = "late"
        elif focus.blocked:
            reason = "blocked"
        risk = join(say("risk", name=_short(focus.title), score=focus.risk, progress=focus.progress),
                    say(reason, date=_date(focus.due_date, locale)))

    if not snapshot.groups:
        adoption = say("no_groups")
    elif not snapshot.measured:
        adoption = say("unmeasured")
    else:
        measured, groups, behind = snapshot.measured, snapshot.groups, snapshot.behind
        if locale == "fr":
            measured = f"{measured} groupe{'s' if measured > 1 else ''}"
            behind = "Chaque groupe mesuré atteint sa cible."
            if snapshot.behind == 1:
                behind = "Un groupe reste sous son objectif."
            elif snapshot.behind > 1:
                behind = f"{snapshot.behind} groupes restent sous leur objectif."
        adoption = say("coverage", measured=measured, groups=groups, behind=behind)
        if snapshot.stale:
            adoption = join(adoption, say("stale", count=snapshot.stale))
    if snapshot.open_actions:
        actions = say("actions", late=snapshot.overdue_actions, open=snapshot.open_actions)
        if locale == "fr":
            if snapshot.open_actions == 1:
                actions = "La seule action ouverte est en retard." if snapshot.overdue_actions else "Une action reste ouverte, sans retard."
            elif snapshot.overdue_actions == 1:
                actions = f"Une des {snapshot.open_actions} actions ouvertes est en retard."
            elif not snapshot.overdue_actions:
                actions = f"Aucune des {snapshot.open_actions} actions ouvertes n’est en retard."
        adoption = join(adoption, actions)

    if focus and focus.late:
        step = say("replan", name=_short(focus.title))
    elif snapshot.overdue_actions:
        pending = min((r for r in rows if r.overdue_actions), key=lambda r: r.oldest_due)
        step = say("follow_up", name=_short(pending.title), date=_date(pending.oldest_due, locale))
    elif focus and (focus.risk >= 70 or focus.status == "at-risk"):
        step = say("mitigate", name=_short(focus.title))
    elif variance(largest) > 0:
        step = say("control", name=_short(largest.title))
    elif snapshot.behind:
        group = max(rows, key=lambda r: r.behind)
        step = say("measure" if group.stale else "support", name=_short(group.title))
    elif snapshot.stale or snapshot.measured < snapshot.groups:
        group = max(rows, key=lambda r: r.groups - r.measured + r.stale)
        step = say("measure", name=_short(group.title))
    elif focus:
        step = say("schedule", name=_short(focus.title))
    else:
        step = say("monitor")

    return dict(
        summary=join(say("delivery", progress=snapshot.avg_progress), outlook),
        finance=finance, risk=risk, adoption=adoption, next=step, method=say("method"),
    )
