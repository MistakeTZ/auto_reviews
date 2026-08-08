import httpx
import logging
import time

logger = logging.getLogger("wb_chat_client")


class WBChatClient:
    BASE_URL = "https://buyer-chat-api.wildberries.ru/api/v1/seller"

    def __init__(self, client: httpx.AsyncClient | None = None):
        # Если клиент передан извне (например, общий пул раннера) — используем его
        self._client = client
        self._external_client = client is not None

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            self._client = httpx.AsyncClient(timeout=15.0)
            self._external_client = False
        return self._client

    def _headers(self, token: str) -> dict:
        if ":" in token and "." not in token:
            parts = token.split(":")
            client_id = parts[0].strip()
            api_key = parts[1].strip()
            return {
                "Client-Id": client_id,
                "Api-Key": api_key,
                "Content-Type": "application/json"
            }
        return {"Authorization": token.strip()}

    async def _get_last_message(self, client: httpx.AsyncClient, headers: dict, chat_id: str) -> dict:
        url = "https://api-seller.ozon.ru/v3/chat/history"
        payload = {
            "chat_id": chat_id,
            "limit": 1,
            "direction": "Backward"
        }
        try:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 200:
                data = response.json()
                messages = data.get("messages") or []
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
            logger.error("Failed to get Ozon chat history for chat %s: %s", chat_id, e)
        return {}

    async def get_chats(self, token: str) -> list:
        client = await self._get_client()
        if ":" in token and "." not in token:
            import asyncio
            headers = self._headers(token)
            payload = {
                "filter": {
                    "chat_status": "ALL",
                    "unread_only": False
                },
                "limit": 100
            }
            logger.info("[ozon] request method=POST url=%s payload=%s", "https://api-seller.ozon.ru/v3/chat/list", payload)
            response = await client.post(
                "https://api-seller.ozon.ru/v3/chat/list",
                headers=headers,
                json=payload
            )
            body_text = response.text
            logger.info("[ozon] response status=%s body=%s", response.status_code, body_text[:4000])
            response.raise_for_status()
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

            # Fetch last messages concurrently using a semaphore to limit RPS to 45
            sem = asyncio.Semaphore(45)
            async def fetch_with_sem(cid: str):
                async with sem:
                    return await self._get_last_message(client, headers, cid)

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
                        from datetime import datetime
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
            return mapped_chats

        response = await client.get(
            f"{self.BASE_URL}/chats", headers=self._headers(token)
        )
        response.raise_for_status()
        return response.json().get("result") or []

    async def get_events(self, token: str, cursor: int) -> dict:
        if ":" in token and "." not in token:
            return {"next": cursor, "events": []}

        client = await self._get_client()
        response = await client.get(
            f"{self.BASE_URL}/events",
            params={"next": cursor},
            headers=self._headers(token),
        )
        response.raise_for_status()
        return response.json().get("result") or {}

    async def send_message(self, token: str, reply_sign: str, text: str) -> dict:
        client = await self._get_client()
        if ":" in token and "." not in token:
            headers = self._headers(token)
            payload = {
                "chat_id": reply_sign,
                "text": text
            }
            logger.info("[ozon] request method=POST url=%s payload=%s", "https://api-seller.ozon.ru/v1/chat/send/message", payload)
            response = await client.post(
                "https://api-seller.ozon.ru/v1/chat/send/message",
                headers=headers,
                json=payload
            )
            body_text = response.text
            logger.info("[ozon] response status=%s body=%s", response.status_code, body_text[:4000])
            response.raise_for_status()
            data = response.json()
            return {
                "addTime": int(time.time()),
                "result": data.get("result") or "success"
            }

        response = await client.post(
            f"{self.BASE_URL}/message",
            headers=self._headers(token),
            json={"replySign": reply_sign, "message": text},
        )
        try:
            data = response.json()
        except Exception:
            response.raise_for_status()
            raise ValueError

        if not data.get("result"):
            logger.warning(data)
            response.raise_for_status()
            raise ValueError

        return data.get("result") or {}

    async def close(self):
        if self._client and not self._external_client and not self._client.is_closed:
            await self._client.aclose()
