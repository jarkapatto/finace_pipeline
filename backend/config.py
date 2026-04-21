from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    DATABASE_URL: str
    API_KEY: str
    DEBUG: bool 
    DB_NAME: str 
    DB_USER: str 
    DB_PASSWORD: str
    DB_HOST: str 
    DB_PORT: str 
    POPPLER_PATH: str 
    # ชี้ไปที่ไฟล์ .env ที่อยู่ที่ Root
    model_config = SettingsConfigDict(env_file=".env")

settings = Settings()