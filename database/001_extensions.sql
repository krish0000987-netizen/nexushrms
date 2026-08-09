-- ====================================================
-- FILE: 001_extensions.sql
-- Enable required PostgreSQL extensions
-- ====================================================

-- UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Encryption
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Full-text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Vector similarity search for AI/RAG (pgvector)
CREATE EXTENSION IF NOT EXISTS vector;

-- Row-level security (built-in, but ensure it's available)
-- Referenced in later migration files via RLS policies

-- ====================================================
-- Notes:
-- - uuid-ossp: Used for generating UUIDs instead of serial IDs
-- - pgcrypto: Used for hashing sensitive data
-- - pg_trgm: Used for fuzzy text search (global search)
-- - vector: Used for AI embeddings (pgvector for RAG)
-- ====================================================
