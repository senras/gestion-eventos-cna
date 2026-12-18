from fastapi import APIRouter

from app.api.v1 import auth, checkin_export, events, files, payments, registrations

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(events.router)
api_router.include_router(registrations.router)
api_router.include_router(files.router)
api_router.include_router(payments.router)
api_router.include_router(checkin_export.router)
