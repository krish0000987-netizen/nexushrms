-- ====================================================
-- FILE: 009_ai_pgvector.sql
-- pgvector functions for RAG (Retrieval Augmented Generation)
-- Run this AFTER 007_views.sql
-- ====================================================

-- ============================================
-- FUNCTION: match_knowledge_chunks
-- Find relevant knowledge chunks for a given query embedding
-- Uses cosine similarity via pgvector
-- ============================================
CREATE OR REPLACE FUNCTION match_knowledge_chunks(
  query_embedding vector,
  match_count INT DEFAULT 10,
  match_threshold FLOAT DEFAULT 0.7,
  p_organization_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  knowledge_document_id UUID,
  chunk_text TEXT,
  chunk_index INTEGER,
  similarity FLOAT,
  metadata JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    kc.id,
    kc.knowledge_document_id,
    kc.chunk_text,
    kc.chunk_index,
    1 - (kc.embedding <=> query_embedding) as similarity,
    kc.metadata
  FROM knowledge_chunks kc
  WHERE kc.embedding IS NOT NULL
    AND (p_organization_id IS NULL OR kc.organization_id = p_organization_id)
    AND 1 - (kc.embedding <=> query_embedding) >= match_threshold
  ORDER BY kc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- FUNCTION: search_knowledge
-- Text-based search on knowledge chunks (fallback when no embedding)
-- ============================================
CREATE OR REPLACE FUNCTION search_knowledge(
  search_query TEXT,
  match_count INT DEFAULT 10,
  p_organization_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  knowledge_document_id UUID,
  chunk_text TEXT,
  chunk_index INTEGER,
  relevance FLOAT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    kc.id,
    kc.knowledge_document_id,
    kc.chunk_text,
    kc.chunk_index,
    ts_rank(to_tsvector('english', kc.chunk_text), plainto_tsquery('english', search_query)) as relevance
  FROM knowledge_chunks kc
  WHERE (p_organization_id IS NULL OR kc.organization_id = p_organization_id)
    AND to_tsvector('english', kc.chunk_text) @@ plainto_tsquery('english', search_query)
  ORDER BY relevance DESC
  LIMIT match_count;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- FUNCTION: upsert_knowledge_chunk
-- Insert or update a knowledge chunk with embedding
-- ============================================
CREATE OR REPLACE FUNCTION upsert_knowledge_chunk(
  p_knowledge_document_id UUID,
  p_organization_id UUID,
  p_chunk_text TEXT,
  p_chunk_index INTEGER,
  p_embedding vector,
  p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO knowledge_chunks (
    knowledge_document_id, organization_id, chunk_text, chunk_index, embedding, metadata
  )
  VALUES (
    p_knowledge_document_id, p_organization_id, p_chunk_text, p_chunk_index, p_embedding, p_metadata
  )
  ON CONFLICT (knowledge_document_id, chunk_index)
  DO UPDATE SET
    chunk_text = EXCLUDED.chunk_text,
    embedding = EXCLUDED.embedding,
    metadata = EXCLUDED.metadata
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: delete_knowledge_by_document
-- Delete all chunks for a document
-- ============================================
CREATE OR REPLACE FUNCTION delete_knowledge_by_document(p_knowledge_document_id UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM knowledge_chunks WHERE knowledge_document_id = p_knowledge_document_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: get_ai_context_summary
-- Get a summary of available data for AI context
-- (Permission-aware, returns only counts/summaries)
-- ============================================
CREATE OR REPLACE FUNCTION get_ai_context_summary(
  p_organization_id UUID,
  p_user_id UUID DEFAULT auth.uid()
)
RETURNS JSONB AS $$
DECLARE
  v_summary JSONB;
BEGIN
  v_summary := jsonb_build_object(
    'employees', (SELECT COUNT(*) FROM employees WHERE organization_id = p_organization_id AND is_deleted = false),
    'departments', (SELECT COUNT(*) FROM departments WHERE organization_id = p_organization_id AND is_deleted = false),
    'active_leads', (SELECT COUNT(*) FROM leads WHERE organization_id = p_organization_id AND is_deleted = false AND status NOT IN ('won', 'lost', 'converted')),
    'customers', (SELECT COUNT(*) FROM customers WHERE organization_id = p_organization_id AND is_deleted = false),
    'open_jobs', (SELECT COUNT(*) FROM job_openings WHERE organization_id = p_organization_id AND is_deleted = false AND status = 'open'),
    'candidates', (SELECT COUNT(*) FROM candidates WHERE organization_id = p_organization_id AND is_deleted = false),
    'pending_tasks', (SELECT COUNT(*) FROM tasks WHERE organization_id = p_organization_id AND is_deleted = false AND status NOT IN ('completed', 'cancelled')),
    'pending_leaves', (SELECT COUNT(*) FROM leave_applications WHERE organization_id = p_organization_id AND is_deleted = false AND status = 'pending'),
    'active_field_employees', (SELECT COUNT(*) FROM field_employees WHERE organization_id = p_organization_id AND is_deleted = false AND is_active = true),
    'deals', (SELECT COUNT(*) FROM deals WHERE organization_id = p_organization_id AND is_deleted = false),
    'field_visits_today', (SELECT COUNT(*) FROM field_visits WHERE organization_id = p_organization_id AND is_deleted = false AND check_in_at::date = CURRENT_DATE),
    'cold_calls_today', (SELECT COUNT(*) FROM cold_calls WHERE organization_id = p_organization_id AND is_deleted = false AND call_started_at::date = CURRENT_DATE)
  );

  -- Add payroll info if user has payroll permission
  IF public.has_permission('payroll', 'read') THEN
    v_summary := v_summary || jsonb_build_object(
      'pending_payroll', (SELECT COUNT(*) FROM payroll_runs pr WHERE pr.organization_id = p_organization_id AND pr.status = 'draft'),
      'payroll_this_period', (SELECT COUNT(*) FROM payroll_runs pr JOIN payroll_periods pp ON pp.id = pr.payroll_period_id WHERE pr.organization_id = p_organization_id AND pp.start_date >= DATE_TRUNC('month', CURRENT_DATE) AND pp.start_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month'),
      'total_payroll_cost', (SELECT COALESCE(SUM(net_salary), 0) FROM payroll_runs pr JOIN payroll_periods pp ON pp.id = pr.payroll_period_id WHERE pr.organization_id = p_organization_id AND pp.start_date >= DATE_TRUNC('month', CURRENT_DATE) AND pp.start_date < DATE_TRUNC('month', CURRENT_DATE) + INTERVAL '1 month')
    );
  END IF;

  RETURN v_summary;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- FUNCTION: safe_ai_query
-- Execute a whitelisted SQL query for the AI assistant
-- Only allows SELECT statements against approved tables
-- ============================================
CREATE OR REPLACE FUNCTION safe_ai_query(
  p_query TEXT,
  p_organization_id UUID DEFAULT public.user_organization_id()
)
RETURNS SETOF RECORD AS $$
DECLARE
  v_allowed_tables TEXT[] := ARRAY[
    'v_employee_full_details', 'v_attendance_summary', 'v_dashboard_kpis',
    'v_payroll_summary', 'v_leave_balance_view', 'v_candidate_pipeline',
    'v_crm_pipeline', 'v_sales_performance', 'v_department_stats',
    'v_task_summary', 'v_expense_summary',
    'employees', 'attendance', 'leave_applications', 'leaves',
    'leads', 'customers', 'contacts', 'deals', 'tasks', 'goals',
    'appraisals', 'interview', 'field_visits', 'sales_activities',
    'cold_calls', 'payroll_runs', 'expenses', 'departments'
  ];
  v_normalized_query TEXT;
  v_table_found BOOLEAN;
BEGIN
  -- Normalize query for analysis
  v_normalized_query := LOWER(TRIM(p_query));

  -- Must start with SELECT
  IF NOT v_normalized_query LIKE 'select%' THEN
    RAISE EXCEPTION 'Only SELECT queries are allowed';
  END IF;

  -- Reject dangerous keywords
  IF v_normalized_query ~* '(drop|delete|update|insert|alter|truncate|create|grant|revoke|exec|execute|;)' THEN
    RAISE EXCEPTION 'Query contains forbidden keywords';
  END IF;

  -- Check for allowed tables
  FOR v_table_found IN SELECT EXISTS (
    SELECT 1 FROM unnest(v_allowed_tables) t(tbl)
    WHERE v_normalized_query LIKE '%' || LOWER(t.tbl) || '%'
  ) LOOP
    IF NOT v_table_found THEN
      RAISE EXCEPTION 'Query must reference only allowed tables';
    END IF;
  END LOOP;

  -- Always filter by organization
  IF v_normalized_query NOT LIKE '%organization_id%' AND v_normalized_query NOT LIKE '%organization_id =%' THEN
    RAISE EXCEPTION 'Query must include organization_id filter';
  END IF;

  RETURN QUERY EXECUTE p_query;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;
