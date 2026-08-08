import asyncio
import json
import logging
from typing import Dict, List, Optional

import aiohttp

logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)


class ChatProcessor:
    def __init__(self, api_key):
        self.api_key = api_key
        self.is_ozon = ":" in api_key if api_key else False
        if self.is_ozon:
            parts = api_key.split(":")
            self.client_id = parts[0].strip()
            self.ozon_api_key = parts[1].strip()
            self.headers = {
                "Client-Id": self.client_id,
                "Api-Key": self.ozon_api_key,
                "Content-Type": "application/json",
            }
        else:
            self.headers = {
                "Authorization": api_key,
                "Content-Type": "application/json",
            }

    def _serialize_payload(self, payload) -> str:
        if payload is None:
            return "null"
        if isinstance(payload, (str, int, float, bool)):
            return str(payload)
        try:
            return json.dumps(payload, ensure_ascii=False, default=str)
        except TypeError:
            return str(payload)

    def _log_ozon_request(self, method: str, url: str, payload=None) -> None:
        if not self.is_ozon:
            return
        logger.info(
            "[ozon] request method=%s url=%s payload=%s",
            method,
            url,
            self._serialize_payload(payload)[:4000],
        )

    def _log_ozon_response(self, method: str, url: str, status: int, payload) -> None:
        if not self.is_ozon:
            return
        logger.info(
            "[ozon] response method=%s url=%s status=%s body=%s",
            method,
            url,
            status,
            self._serialize_payload(payload)[:4000],
        )

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        return True

    async def _parse_response(self, response: aiohttp.ClientResponse, method: str, url: str):
        try:
            payload = await response.json()
            if self.is_ozon:
                self._log_ozon_response(method, url, response.status, payload)
            return payload
        except aiohttp.ContentTypeError:
            text = await response.text()
            if not text.strip():
                # WB often returns empty body on success for write endpoints.
                if self.is_ozon:
                    self._log_ozon_response(method, url, response.status, {})
                return {}
            logger.warning(
                "[%s] non-json %s response status=%s url=%s body=%s",
                "ozon" if self.is_ozon else "wb",
                method,
                response.status,
                url,
                text[:500],
            )
            if self.is_ozon:
                self._log_ozon_response(method, url, response.status, {"raw": text})
            return {
                "status": response.status,
                "raw": text,
            }
        except Exception as exc:
            logger.warning(
                "[%s] failed to parse %s response status=%s url=%s: %s",
                "ozon" if self.is_ozon else "wb",
                method,
                response.status,
                url,
                exc,
            )
            if self.is_ozon:
                self._log_ozon_response(method, url, response.status, {"error": str(exc)})
            return {
                "status": response.status,
                "error": str(exc),
            }

    async def _get(self, url, params=None):
        if self.is_ozon:
            self._log_ozon_request("GET", url, params)
        async with aiohttp.ClientSession(headers=self.headers) as session:
            async with session.get(url, params=params) as response:
                return await self._parse_response(response, "GET", url)

    async def _post(self, url, json_data=None):
        if self.is_ozon:
            self._log_ozon_request("POST", url, json_data)
        async with aiohttp.ClientSession(headers=self.headers) as session:
            async with session.post(url, json=json_data) as response:
                return await self._parse_response(response, "POST", url)

    async def _patch(self, url, json_data=None):
        if self.is_ozon:
            self._log_ozon_request("PATCH", url, json_data)
        async with aiohttp.ClientSession(headers=self.headers) as session:
            async with session.patch(url, json=json_data) as response:
                return await self._parse_response(response, "PATCH", url)

    async def get_feedbacks(
        self,
        is_answered: bool = False,
        take: int = 2,
        skip: int = 0,
    ) -> List[Dict]:
        if self.is_ozon:
            payload = {
                "filter": {},
                "limit": take,
                "offset": skip
            }
            if is_answered is False:
                payload["filter"]["show_without_response"] = True

            res = await self._post("https://api-seller.ozon.ru/v1/review/list", json_data=payload)
            if not isinstance(res, dict) or "reviews" not in res:
                return []

            reviews = res.get("reviews") or []
            result = []
            for r in reviews:
                sku = r.get("sku") or 0
                comment = r.get("comment") or {}
                comment_text = comment.get("text") if isinstance(comment, dict) else None

                # Double check is_answered matching
                if is_answered is True and not comment_text:
                    continue
                if is_answered is False and comment_text:
                    continue

                mapped = {
                    "id": str(r.get("review_id") or ""),
                    "answer": {
                        "text": comment_text,
                        "editable": False
                    } if comment_text else None,
                    "productDetails": {
                        "nmId": sku,
                        "productName": f"SKU {sku}"
                    },
                    "productValuation": int(r.get("rating") or 0),
                    "text": str(r.get("text") or ""),
                    "createdDate": str(r.get("created_at") or ""),
                    "userName": str(r.get("author_name") or ""),
                    "pros": str(r.get("pros") or ""),
                    "cons": str(r.get("cons") or ""),
                    "photoLinks": r.get("photos") or [],
                    "video": r.get("video")
                }
                result.append(mapped)
            return result

        if is_answered == "all":
            answered = await self.get_feedbacks(is_answered=True, take=take, skip=skip)
            await asyncio.sleep(0.5)
            unanswered = await self.get_feedbacks(
                is_answered=False, take=take, skip=skip
            )
            return answered + unanswered

        url = "https://feedbacks-api.wildberries.ru/api/v1/feedbacks"

        res = await self._get(
            url,
            params={"isAnswered": str(is_answered).lower(), "take": take, "skip": skip},
        )
        return res.get("data", {}).get("feedbacks", []) if isinstance(res, dict) else []

    async def get_feedback(self, feedback_id: str) -> Dict:
        if self.is_ozon:
            res = await self._post("https://api-seller.ozon.ru/v1/review/info", json_data={"review_id": feedback_id})
            if not isinstance(res, dict):
                return {}

            r = res.get("review") or res
            sku = r.get("sku") or 0
            comment = r.get("comment") or {}
            comment_text = comment.get("text") if isinstance(comment, dict) else None

            return {
                "id": str(r.get("review_id") or ""),
                "answer": {
                    "text": comment_text,
                    "editable": False
                } if comment_text else None,
                "productDetails": {
                    "nmId": sku,
                    "productName": f"SKU {sku}"
                },
                "productValuation": int(r.get("rating") or 0),
                "text": str(r.get("text") or ""),
                "createdDate": str(r.get("created_at") or ""),
                "userName": str(r.get("author_name") or ""),
                "pros": str(r.get("pros") or ""),
                "cons": str(r.get("cons") or ""),
                "photoLinks": r.get("photos") or [],
                "video": r.get("video")
            }

        url = "https://feedbacks-api.wildberries.ru/api/v1/feedback"
        res = await self._get(url, params={"id": feedback_id})
        if not isinstance(res, dict):
            return {}

        data = res.get("data")
        if isinstance(data, dict):
            feedback = data.get("feedback")
            if isinstance(feedback, dict):
                return feedback
            return data
        return {}

    async def send_message(self, reply_sign: str, text: str):
        url = "https://buyer-chat-api.wildberries.ru/api/v1/seller/message"
        return await self._post(
            url,
            json_data={"replySign": reply_sign, "message": text},
        )

    async def get_questions(
        self,
        is_answered: bool = False,
        take: int = 50,
        skip: int = 0,
    ) -> List[Dict]:
        if self.is_ozon:
            status_filter = "ANSWERED" if is_answered else "NEW"
            payload = {
                "filter": {
                    "status": status_filter
                },
                "limit": take
            }
            res = await self._post("https://api-seller.ozon.ru/v1/question/list", json_data=payload)
            if not isinstance(res, dict) or "questions" not in res:
                return []

            questions = res.get("questions") or []
            result = []
            for q in questions:
                q_id = str(q.get("question_id") or "")
                sku = q.get("sku") or 0

                answer_text = None
                if status_filter == "ANSWERED":
                    answers_res = await self._post("https://api-seller.ozon.ru/v1/question/answer/list", json_data={"question_id": q_id, "sku": int(sku)})
                    if isinstance(answers_res, dict) and "answers" in answers_res:
                        answers = answers_res.get("answers") or []
                        if answers:
                            answer_text = answers[0].get("text")

                mapped = {
                    "id": q_id,
                    "productDetails": {
                        "nmId": sku,
                        "productName": f"SKU {sku}"
                    },
                    "text": str(q.get("text") or ""),
                    "createdDate": str(q.get("created_at") or ""),
                    "answer": {
                        "text": answer_text,
                        "editable": True
                    } if answer_text else None,
                    "state": str(q.get("status") or "none"),
                    "userName": "Customer"
                }
                result.append(mapped)
            return result

        url = "https://feedbacks-api.wildberries.ru/api/v1/questions"
        res = await self._get(
            url,
            params={"isAnswered": str(is_answered).lower(), "take": take, "skip": skip},
        )
        return res.get("data", {}).get("questions", []) if isinstance(res, dict) else []

    async def get_chat_events(
        self,
        next_cursor: Optional[int] = None,
        limit: int = 100,
    ) -> Dict:
        url = "https://buyer-chat-api.wildberries.ru/api/v1/seller/events"
        params = {"limit": limit}
        if next_cursor:
            params["next"] = next_cursor
        res = await self._get(
            url,
            params=params,
        )
        return res.get("result", {}) if isinstance(res, dict) else {}

    async def answer_feedback(
        self,
        feedback_id: str,
        text: str,
        only_post: bool = False,
    ) -> Dict:
        if self.is_ozon:
            url = "https://api-seller.ozon.ru/v1/review/comment/create"
            payload = {
                "mark_review_as_processed": True,
                "review_id": feedback_id,
                "text": text
            }
            res = await self._post(url, json_data=payload)
            if isinstance(res, dict) and "comment_id" in res:
                return True
            return res

        text = (
            text.replace("\\n", "\n")
            .replace("\\r", "\r")
            .replace("\\", "")
        )
        logger.info(f"Answer feedback: {feedback_id}, text: {text}")

        url = "https://feedbacks-api.wildberries.ru/api/v1/feedbacks/answer"
        payload = {"id": feedback_id, "text": text}
        last_response = {}
        methods = (
            [self._post]
            if only_post
            else [
                self._post,
                self._patch,
            ]
        )
        for request in methods:
            try:
                res = await request(url, json_data=payload)
            except Exception as exc:
                logger.warning(
                    "[feedbacks] answer request failed method=%s feedback_id=%s: %s",
                    request.__name__,
                    feedback_id,
                    exc,
                )
                continue
            if not res:
                return True

            if isinstance(res, dict) and not res.get("error") and not res.get("errors"):
                return True

            last_response = last_response or res

        return last_response

    async def answer_question(
        self, question_id: str, text: str, state: str = "none", sku: Optional[str] = None
    ) -> Dict:
        if self.is_ozon:
            url = "https://api-seller.ozon.ru/v1/question/answer/create"
            payload = {
                "question_id": question_id,
                "sku": int(sku) if sku else 0,
                "text": text
            }
            res = await self._post(url, json_data=payload)
            if isinstance(res, dict) and not res.get("error") and not res.get("errors"):
                return True
            return res

        url = "https://feedbacks-api.wildberries.ru/api/v1/questions"
        payload = {"id": question_id, "answer": {"text": text}, "state": state}
        res = await self._patch(url, json_data=payload)
        return res if isinstance(res, dict) else {"raw": res}

    async def get_count_unanswered_questions(self) -> int:
        if self.is_ozon:
            res = await self._post("https://api-seller.ozon.ru/v1/question/count", json_data={})
            if isinstance(res, dict):
                result = res.get("result") or res
                if isinstance(result, dict):
                    return int(result.get("new") or result.get("unprocessed") or 0)
            return 0

        url = "https://feedbacks-api.wildberries.ru/api/v1/questions/count-unanswered"
        res = await self._get(url)
        if isinstance(res, dict):
            return int(res.get("data", {}).get("countUnanswered", 0))
        return 0

    async def get_count_unanswered_feedbacks(self) -> int:
        if self.is_ozon:
            res = await self._post("https://api-seller.ozon.ru/v2/review/count", json_data={})
            if not isinstance(res, dict) or ("counts" not in res and "error" in res):
                res = await self._post("https://api-seller.ozon.ru/v1/review/count", json_data={})

            if isinstance(res, dict) and "counts" in res:
                counts = res.get("counts") or []
                for item in counts:
                    status = str(item.get("status") or "").lower()
                    if status in ("new", "waiting_for_reply", "unprocessed", "unanswered"):
                        return int(item.get("count") or 0)
            return 0

        url = "https://feedbacks-api.wildberries.ru/api/v1/feedbacks/count-unanswered"
        res = await self._get(url)
        if isinstance(res, dict):
            return int(res.get("data", {}).get("countUnanswered", 0))
        return 0

    async def get_questions_by_nm_ids(
        self,
        nm_ids: List[int],
        take: int = 10000,
    ) -> List[Dict]:
        if self.is_ozon:
            all_questions = []
            for is_answered in (True, False):
                questions = await self.get_questions(is_answered=is_answered, take=take)
                for q in questions:
                    sku = q.get("productDetails", {}).get("nmId")
                    if sku in nm_ids or str(sku) in [str(x) for x in nm_ids]:
                        all_questions.append(q)
            return all_questions

        url = "https://feedbacks-api.wildberries.ru/api/v1/questions"
        all_questions: List[Dict] = []
        for nm_id in nm_ids:
            for is_answered in (True, False):
                res = await self._get(
                    url,
                    params={
                        "isAnswered": str(is_answered).lower(),
                        "nmId": nm_id,
                        "take": take,
                        "skip": 0,
                    },
                )
                questions = (
                    res.get("data", {}).get("questions", [])
                    if isinstance(res, dict)
                    else []
                )
                all_questions.extend(questions)
                await asyncio.sleep(0.35)
        return all_questions
