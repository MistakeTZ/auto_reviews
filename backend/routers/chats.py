from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
import httpx
import logging
import time
from datetime import datetime, timedelta, timezone

import database.crud as crud
import database.schemas as schemas
import database.database as database
import database.models as models
from routers.auth import get_current_user, check_active_spam_subscription
from services.data import TRIAL_DAYS

logger = logging.getLogger(__name__)
router = APIRouter()

WB_CHATS_CACHE_TTL_SECONDS = 10 * 60
_wb_chats_cache: dict[str, tuple[float, List[dict]]] = {}


async def fetch_wb_chats(token: str) -> List[dict]:
    cached = _wb_chats_cache.get(token)
    now = time.time()
    if cached and cached[0] > now:
        return cached[1]

    if ":" in token and "." not in token:
        import asyncio
        parts = token.split(":")
        client_id = parts[0].strip()
        api_key = parts[1].strip()
        url = "https://api-seller.ozon.ru/v3/chat/list"
        headers = {
            "Client-Id": client_id,
            "Api-Key": api_key,
            "Content-Type": "application/json"
        }
        payload = {
            "filter": {
                "unread_only": False
            },
            "limit": 100
        }
        logger.info("[ozon] request method=POST url=%s payload=%s", url, payload)
        async with httpx.AsyncClient(timeout=15.0) as client:
            try:
                response = await client.post(url, headers=headers, json=payload)
                body_text = response.text
                logger.info("[ozon] response status=%s body=%s", response.status_code, body_text[:4000])
                if response.status_code == 200:
                    data = response.json()
                    chats = data.get("chats") or []
                    
                    # Filter valid buyer seller chats
                    valid_chats = []
                    for c in chats:
                        chat_data = c.get("chat") or {}
                        chat_id = str(chat_data.get("chat_id") or "")
                        chat_type = chat_data.get("chat_type")
                        if chat_type and chat_type != "BUYER_SELLER":
                            continue
                        if chat_id:
                            valid_chats.append((c, chat_id))

                    async def get_last_message(cid: str) -> dict:
                        history_url = "https://api-seller.ozon.ru/v3/chat/history"
                        history_payload = {
                            "chat_id": cid,
                            "limit": 1,
                            "direction": "Backward"
                        }
                        try:
                            res = await client.post(history_url, headers=headers, json=history_payload)
                            if res.status_code == 200:
                                hist_data = res.json()
                                messages = hist_data.get("messages") or []
                                if messages:
                                    msg = messages[0]
                                    msg_data = msg.get("data") or []
                                    text = msg_data[0] if msg_data else ""
                                    user_type = msg.get("user", {}).get("type") or "customer"
                                    created_at = msg.get("created_at")
                                    return {
                                        "text": text,
                                        "sender": "client" if user_type == "customer" else "seller",
                                        "created_at": created_at
                                    }
                        except Exception as e:
                            logger.error("Failed to get Ozon chat history for chat %s: %s", cid, e)
                        return {}

                    # Limit concurrency to 45 RPS
                    sem = asyncio.Semaphore(45)
                    async def fetch_with_sem(cid: str):
                        async with sem:
                            return await get_last_message(cid)

                    tasks = [fetch_with_sem(cid) for _, cid in valid_chats]
                    last_messages = await asyncio.gather(*tasks)

                    mapped_chats = []
                    for (c, chat_id), last_msg_info in zip(valid_chats, last_messages):
                        chat_data = c.get("chat") or {}
                        text = last_msg_info.get("text") or ""
                        sender = last_msg_info.get("sender") or "client"
                        created_at = last_msg_info.get("created_at") or chat_data.get("created_at")
                        
                        add_timestamp = 0
                        if created_at:
                            try:
                                dt = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
                                add_timestamp = int(dt.timestamp())
                            except Exception:
                                pass
                        
                        mapped_chats.append({
                            "chatID": chat_id,
                            "clientName": "Покупатель",
                            "lastMessage": {
                                "text": text,
                                "addTimestamp": add_timestamp,
                                "sender": sender
                            },
                            "replySign": chat_id
                        })
                    _wb_chats_cache[token] = (now + WB_CHATS_CACHE_TTL_SECONDS, mapped_chats)
                    return mapped_chats
                else:
                    raise HTTPException(
                        status_code=response.status_code,
                        detail=f"Ozon API error: {response.text}",
                    )
            except Exception as e:
                if isinstance(e, HTTPException):
                    raise e
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Failed to communicate with Ozon chat API: {str(e)}",
                )

    url = "https://buyer-chat-api.wildberries.ru/api/v1/seller/chats"
    headers = {"Authorization": token}
    async with httpx.AsyncClient(timeout=15.0) as client:
        try:
            response = await client.get(url, headers=headers)
            if response.status_code == 200:
                data = response.json()
                chats = data.get("result") or []
                _wb_chats_cache[token] = (now + WB_CHATS_CACHE_TTL_SECONDS, chats)
                return chats
            else:
                raise HTTPException(
                    status_code=response.status_code,
                    detail=f"Wildberries API error: {response.text}",
                )
        except Exception as e:
            if isinstance(e, HTTPException):
                raise e
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to communicate with Wildberries chat API: {str(e)}",
            )


@router.get("/recent")
async def get_recent_chats(
    current_user: models.User = Depends(check_active_spam_subscription),
):
    token = (current_user.wb_chat_api_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Wildberries chat API token is not configured in settings.",
        )

    chats = await fetch_wb_chats(token)

    def get_timestamp(c):
        lm = c.get("lastMessage") or {}
        return lm.get("addTimestamp") or 0

    sorted_chats = sorted(chats, key=get_timestamp, reverse=True)

    recent = []
    for chat in sorted_chats[:100]:
        recent.append(
            {
                "chatID": chat.get("chatID"),
                "clientName": chat.get("clientName") or "Покупатель",
                "lastMessageText": (chat.get("lastMessage") or {}).get("text") or "",
            }
        )

    return recent


@router.get("/validate-id")
async def validate_chat_id(
    chat_id: str,
    current_user: models.User = Depends(check_active_spam_subscription),
):
    token = (current_user.wb_chat_api_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Wildberries chat API token is not configured in settings.",
        )

    if chat_id.strip() == "":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Chat ID cannot be empty.",
        )
    if current_user.cabinet != "ozon":
        if not chat_id.startswith("1:"):
            chat_id = f"1:{chat_id.strip()}"
    else:
        chat_id = chat_id.strip()
    chats = await fetch_wb_chats(token)
    for chat in chats:
        if chat.get("chatID") == chat_id.strip():
            return {
                "found": True,
                "clientName": chat.get("clientName") or "Покупатель",
            }

    return {"found": False, "clientName": "chat not found"}


@router.get("/stats")
def get_spam_dashboard_stats(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    stats = crud.get_spam_stats(db, current_user.id)
    last_sent = crud.get_spam_sent_messages(db, current_user.id, limit=10)
    return {
        "stats": stats,
        "lastSentMessages": last_sent,
    }


@router.get("/rules", response_model=List[schemas.SpamRule])
def list_spam_rules(
    search: Optional[str] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    return crud.get_spam_rules(db, current_user.id, search=search)


@router.post("/rules", response_model=schemas.SpamRule)
async def create_spam_rule(
    rule: schemas.SpamRuleCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    token = (current_user.wb_chat_api_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Wildberries chat API token must be configured before creating rules.",
        )

    # Resolve reply_sign from Wildberries if not provided by client
    if not rule.reply_sign:
        try:
            chats = await fetch_wb_chats(token)
            for chat in chats:
                if chat.get("chatID") == rule.chat_id.strip():
                    rule.reply_sign = chat.get("replySign")
                    if not rule.client_name:
                        rule.client_name = chat.get("clientName")
                    if chat.get("lastMessage"):
                        rule.last_sent_message_timestamp = chat["lastMessage"].get(
                            "addTimestamp", 0
                        )
                    break
        except Exception as e:
            logger.error(f"Failed to fetch replySign during rule creation: {e}")

    if not rule.reply_sign:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not retrieve replySign for this Chat ID. Please check if the Chat ID exists on Wildberries.",
        )

    return crud.create_spam_rule(db, current_user.id, rule)


@router.post("/rules/bulk", response_model=List[schemas.SpamRule])
async def create_spam_rules_bulk(
    bulk_input: schemas.SpamRulesBulkCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    token = (current_user.wb_chat_api_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Wildberries chat API token must be configured before creating rules.",
        )

    if not bulk_input.chats:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one chat must be selected.",
        )

    # Fetch WB chats to resolve reply signs
    wb_chats = []
    try:
        wb_chats = await fetch_wb_chats(token)
    except Exception as e:
        logger.error(f"Failed to fetch replySign during bulk rule creation: {e}")

    wb_chats_map = {chat.get("chatID"): chat for chat in wb_chats}

    # 1. Create a single common SpamRule row
    db_rule = models.SpamRule(
        user_id=current_user.id,
        chat_id=None,
        client_name=None,
        reply_sign=None,
        frequency_type=bulk_input.frequency_type,
        interval_days=bulk_input.interval_days,
        send_hours=bulk_input.send_hours,
        spam_endlessly=bulk_input.spam_endlessly,
        is_active=bulk_input.is_active,
    )
    db.add(db_rule)
    db.flush()

    for tid in bulk_input.template_ids:
        t = (
            db.query(models.SpamMessageTemplate)
            .filter(
                models.SpamMessageTemplate.id == tid,
                models.SpamMessageTemplate.user_id == current_user.id,
            )
            .first()
        )
        if t:
            jt = models.SpamRuleTemplate(rule_id=db_rule.id, template_id=t.id)
            db.add(jt)

    for text in bulk_input.specific_templates:
        st = models.SpamMessageTemplate(
            user_id=current_user.id, rule_id=db_rule.id, text=text, is_global=False
        )
        db.add(st)
        db.flush()
        jt = models.SpamRuleTemplate(rule_id=db_rule.id, template_id=st.id)
        db.add(jt)

    # 2. Add all selected chats as SpamRuleChat relations
    for chat_input in bulk_input.chats:
        chat_id_stripped = chat_input.chat_id.strip()
        if current_user.cabinet != "ozon":
            final_chat_id = (
                chat_id_stripped
                if chat_id_stripped.startswith("1:")
                else f"1:{chat_id_stripped}"
            )
        else:
            final_chat_id = chat_id_stripped

        reply_sign = chat_input.reply_sign
        client_name = chat_input.client_name
        last_sent_message_timestamp = 0

        wb_chat = wb_chats_map.get(final_chat_id)
        if wb_chat:
            if not reply_sign:
                reply_sign = wb_chat.get("replySign")
            if not client_name:
                client_name = wb_chat.get("clientName")
            if wb_chat.get("lastMessage"):
                last_sent_message_timestamp = wb_chat["lastMessage"].get(
                    "addTimestamp", 0
                )

        if not reply_sign:
            cabinet_name = "Ozon" if current_user.cabinet == "ozon" else "Wildberries"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Could not retrieve replySign for Chat ID {final_chat_id}. Please check if the Chat ID exists on {cabinet_name}.",
            )

        chat_rel = models.SpamRuleChat(
            rule_id=db_rule.id,
            chat_id=final_chat_id,
            client_name=client_name or "Покупатель",
            reply_sign=reply_sign,
            is_active=True,
            last_sent_message_timestamp=last_sent_message_timestamp,
        )
        db.add(chat_rel)

    db.commit()
    db.refresh(db_rule)
    return [db_rule]


@router.put("/rules/{rule_id}/chats/{chat_id}/toggle", response_model=schemas.SpamRule)
async def toggle_rule_chat_activity(
    rule_id: int,
    chat_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    rule = crud.get_spam_rule(db, rule_id, current_user.id)
    if not rule:
        raise HTTPException(status_code=404, detail="Spam rule not found.")

    chat = (
        db.query(models.SpamRuleChat)
        .filter(
            models.SpamRuleChat.rule_id == rule_id,
            models.SpamRuleChat.chat_id == chat_id,
        )
        .first()
    )
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found in this rule.")

    new_active = not chat.is_active
    chat.is_active = new_active

    if new_active:
        token = (current_user.wb_chat_api_token or "").strip()
        if token:
            try:
                chats = await fetch_wb_chats(token)
                found = False
                for c in chats:
                    if c.get("chatID") == chat_id:
                        chat.last_sent_message_timestamp = c.get("lastMessage", {}).get(
                            "addTimestamp", 0
                        )
                        found = True
                        break
                if not found:
                    chat.last_sent_message_timestamp = int(time.time())
            except Exception as e:
                logger.error(
                    "Failed to fetch latest message timestamp for chat %s while toggling active: %s",
                    chat_id,
                    e,
                )
                chat.last_sent_message_timestamp = int(time.time())
        else:
            chat.last_sent_message_timestamp = int(time.time())

    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/rules/{rule_id}/chats/{chat_id}", response_model=schemas.SpamRule)
def delete_rule_chat(
    rule_id: int,
    chat_id: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    rule = crud.get_spam_rule(db, rule_id, current_user.id)
    if not rule:
        raise HTTPException(status_code=404, detail="Spam rule not found.")

    chat = (
        db.query(models.SpamRuleChat)
        .filter(
            models.SpamRuleChat.rule_id == rule_id,
            models.SpamRuleChat.chat_id == chat_id,
        )
        .first()
    )
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found in this rule.")

    db.delete(chat)
    db.commit()
    db.refresh(rule)
    return rule


@router.post("/rules/{rule_id}/chats", response_model=schemas.SpamRule)
async def add_chats_to_rule(
    rule_id: int,
    input_data: schemas.AddChatsToRuleInput,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    rule = crud.get_spam_rule(db, rule_id, current_user.id)
    if not rule:
        raise HTTPException(status_code=404, detail="Spam rule not found.")

    token = (current_user.wb_chat_api_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=400,
            detail="Wildberries chat API token must be configured.",
        )

    # Fetch WB chats to resolve reply signs
    wb_chats = []
    try:
        wb_chats = await fetch_wb_chats(token)
    except Exception as e:
        logger.error(f"Failed to fetch replySign during bulk rule creation: {e}")

    wb_chats_map = {chat.get("chatID"): chat for chat in wb_chats}

    for chat_input in input_data.chats:
        chat_id_stripped = chat_input.chat_id.strip()
        if current_user.cabinet != "ozon":
            final_chat_id = (
                chat_id_stripped
                if chat_id_stripped.startswith("1:")
                else f"1:{chat_id_stripped}"
            )
        else:
            final_chat_id = chat_id_stripped

        # Check if chat already exists in this rule
        exists = (
            db.query(models.SpamRuleChat)
            .filter(
                models.SpamRuleChat.rule_id == rule_id,
                models.SpamRuleChat.chat_id == final_chat_id,
            )
            .first()
        )
        if exists:
            continue

        reply_sign = chat_input.reply_sign
        client_name = chat_input.client_name
        last_sent_message_timestamp = 0

        wb_chat = wb_chats_map.get(final_chat_id)
        if wb_chat:
            if not reply_sign:
                reply_sign = wb_chat.get("replySign")
            if not client_name:
                client_name = wb_chat.get("clientName")
            if wb_chat.get("lastMessage"):
                last_sent_message_timestamp = wb_chat["lastMessage"].get(
                    "addTimestamp", 0
                )

        if not reply_sign:
            cabinet_name = "Ozon" if current_user.cabinet == "ozon" else "Wildberries"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Could not retrieve replySign for Chat ID {final_chat_id}. Please check if the Chat ID exists on {cabinet_name}.",
            )

        chat_rel = models.SpamRuleChat(
            rule_id=rule_id,
            chat_id=final_chat_id,
            client_name=client_name or "Покупатель",
            reply_sign=reply_sign,
            is_active=True,
            last_sent_message_timestamp=last_sent_message_timestamp,
        )
        db.add(chat_rel)

    db.commit()
    db.refresh(rule)
    return rule


@router.put("/rules/{rule_id}", response_model=schemas.SpamRule)
async def update_spam_rule(
    rule_id: int,
    rule_in: schemas.SpamRuleUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    token = (current_user.wb_chat_api_token or "").strip()

    db_rule = crud.get_spam_rule(db, rule_id, current_user.id)
    if not db_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Spam rule not found."
        )

    # If changes is_active to true, fetch last message addTimestamp for rule and its active chats
    if rule_in.is_active is True and not db_rule.is_active:
        logger.info(
            "Current last_sent_message_timestamp: %s, fetching latest message timestamp for rule_id: %s",
            db_rule.last_sent_message_timestamp,
            rule_id,
        )
        try:
            chats = await fetch_wb_chats(token)
            wb_chats_map = {c.get("chatID"): c for c in chats}
        except Exception as e:
            logger.error("Failed to fetch chats from API during rule activation: %s", e)
            wb_chats_map = {}

        # Update legacy single-chat timestamp
        chat_id_to_find = (rule_in.chat_id or db_rule.chat_id or "").strip()
        if chat_id_to_find in wb_chats_map:
            rule_in.last_sent_message_timestamp = wb_chats_map[chat_id_to_find].get(
                "lastMessage", {}
            ).get("addTimestamp", 0)
        else:
            rule_in.last_sent_message_timestamp = int(time.time())

        # Update all active rule chats
        for rule_chat in db_rule.chats:
            if rule_chat.is_active:
                wb_chat = wb_chats_map.get(rule_chat.chat_id)
                if wb_chat:
                    rule_chat.last_sent_message_timestamp = wb_chat.get(
                        "lastMessage", {}
                    ).get("addTimestamp", 0)
                else:
                    rule_chat.last_sent_message_timestamp = int(time.time())

    # If chat_id is changing, resolve the new reply_sign
    if rule_in.chat_id is not None:
        if not rule_in.reply_sign:
            try:
                chats = await fetch_wb_chats(token)
                for chat in chats:
                    if chat.get("chatID") == rule_in.chat_id.strip():
                        rule_in.reply_sign = chat.get("replySign")
                        if not rule_in.client_name:
                            rule_in.client_name = chat.get("clientName")
                        break
            except Exception as e:
                logger.error(f"Failed to fetch replySign during rule update: {e}")

        if not rule_in.reply_sign:
            cabinet_name = "Ozon" if current_user.cabinet == "ozon" else "Wildberries"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Could not retrieve replySign for the new Chat ID. Please check if the Chat ID exists on {cabinet_name}.",
            )

    db_rule = crud.update_spam_rule(db, rule_id, current_user.id, rule_in)
    return db_rule


@router.delete("/rules/{rule_id}")
def delete_spam_rule(
    rule_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    success = crud.delete_spam_rule(db, rule_id, current_user.id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Spam rule not found."
        )
    return {"ok": True}


@router.get("/templates", response_model=List[schemas.SpamMessageTemplate])
def list_spam_templates(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    return crud.get_spam_templates(db, current_user.id)


@router.post("/templates", response_model=schemas.SpamMessageTemplate)
def create_spam_template(
    template: schemas.SpamMessageTemplateCreate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    return crud.create_spam_template(db, current_user.id, template)


@router.put("/templates/{template_id}", response_model=schemas.SpamMessageTemplate)
def update_spam_template(
    template_id: int,
    template_in: schemas.SpamMessageTemplateUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    db_template = crud.update_spam_template(
        db, template_id, current_user.id, template_in
    )
    if not db_template:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Template not found."
        )
    return db_template


@router.delete("/templates/{template_id}")
def delete_spam_template(
    template_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    success = crud.delete_spam_template(db, template_id, current_user.id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Template not found."
        )
    return {"ok": True}


@router.post("/settings", response_model=schemas.UserPublic)
def update_spam_settings(
    settings_in: schemas.SpamSettingsUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(get_current_user),
):
    if settings_in.wb_chat_api_token is not None:
        token = settings_in.wb_chat_api_token.strip()
        if ":" in token and "." not in token:
            parts = token.split(":")
            if len(parts) != 2:
                raise HTTPException(status_code=400, detail="Неверный формат Ozon ключа. Ожидается Client-Id:Api-Key")
            client_id = parts[0].strip()
            api_key = parts[1].strip()
            if not client_id or not api_key:
                raise HTTPException(status_code=400, detail="Client-Id или Api-Key не могут быть пустыми")

            # Ping Ozon API to verify
            url = "https://api-seller.ozon.ru/v3/chat/list"
            headers = {
                "Client-Id": client_id,
                "Api-Key": api_key,
                "Content-Type": "application/json"
            }
            try:
                response = httpx.post(url, headers=headers, json={
                    "filter": {
                        "chat_type": "BUYER_SELLER"
                    },
                    "limit": 1
                })
                if response.status_code in (401, 403):
                    raise HTTPException(status_code=400, detail="Недействительные учетные данные Ozon (Client-Id или Api-Key не верны)")
            except httpx.HTTPError as e:
                raise HTTPException(status_code=400, detail=f"Ошибка проверки Ozon ключа: {str(e)}")

            current_user.cabinet = "ozon"

        current_user.wb_chat_api_token = token

        # Trial starts after chat token input
        if token and not current_user.respam_trial_activated:
            current_user.respam_trial_activated = True
            now = datetime.now(timezone.utc)
            trial_days = (
                max(int(current_user.respam_registration_bonus_days or 0), 0)
                + TRIAL_DAYS
            )
            current_user.respam_subscription_expires_at = now + timedelta(
                days=trial_days
            )
            current_user.respam_registration_bonus_days = 0
            current_user.respam_tariff_type = "trial"

            # If referred by someone with respam source, extend referrer's respam subscription
            if current_user.referred_by_id and current_user.referral_source == "respam":
                referrer = crud.get_user(db, current_user.referred_by_id)
                if referrer:
                    ref_now = datetime.now(timezone.utc)
                    current_expiry = referrer.respam_subscription_expires_at
                    if current_expiry and current_expiry.tzinfo is None:
                        current_expiry = current_expiry.replace(tzinfo=timezone.utc)

                    if current_expiry and current_expiry > ref_now:
                        referrer.respam_subscription_expires_at = (
                            current_expiry + timedelta(days=7)
                        )
                    else:
                        referrer.respam_subscription_expires_at = ref_now + timedelta(
                            days=7
                        )
                    referrer.respam_tariff_type = "full"
                    db.add(referrer)

    if settings_in.notify_answers_in_chats is not None:
        current_user.notify_answers_in_chats = settings_in.notify_answers_in_chats
    if settings_in.notify_all_messages is not None:
        current_user.notify_all_messages = settings_in.notify_all_messages

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.get("/sent-messages", response_model=List[schemas.SpamSentMessage])
def list_sent_messages(
    rule_id: Optional[int] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(check_active_spam_subscription),
):
    if rule_id:
        # Check rule ownership
        rule = crud.get_spam_rule(db, rule_id, current_user.id)
        if not rule:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Spam rule not found."
            )
        return (
            db.query(models.SpamSentMessage)
            .filter(models.SpamSentMessage.rule_id == rule_id)
            .order_by(models.SpamSentMessage.sent_at.desc())
            .all()
        )
    return crud.get_spam_sent_messages(db, current_user.id)


@router.post("/check-rules")
def check_rules(
    request: schemas.MessagesCheckRequest,
    db: Session = Depends(database.get_db),
):
    if not request.messages:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one message must be provided for checking.",
        )

    templates = (
        db.query(models.SpamMessageTemplate)
        .filter(models.SpamMessageTemplate.text.in_(request.messages))
        .all()
    )

    return {"hide": list(set([template.text for template in templates]))}
