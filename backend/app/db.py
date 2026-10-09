from sqlmodel import SQLModel, create_engine, Session
from app.config import settings
import os

# SQLite database setup with thread safety for FastAPI
connect_args = {"check_same_thread": False}
engine = create_engine(
    f"sqlite:///{settings.SQLITE_DB_PATH}",
    echo=False,
    connect_args=connect_args
)

def init_db():
    os.makedirs(os.path.dirname(settings.SQLITE_DB_PATH), exist_ok=True)
    from app import models  # Ensure all models are registered
    SQLModel.metadata.create_all(engine)

def get_session():
    with Session(engine) as session:
        yield session
