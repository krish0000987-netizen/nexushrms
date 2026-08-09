-- ====================================================
-- FILE: 007_views.sql
-- Database views for common queries and dashboard data
-- Run this AFTER 006_rls.sql
-- ====================================================

-- ============================================
-- VIEW: employee_full_details
-- ============================================
CREATE OR REPLACE VIEW v_employee_full_details AS
SELECT
  e.id,
  e.organization_id,
  e.employee_id,
  e.first_name,
  e.last_name,
  e.email,
  e.phone,
  e.employment_type,
  e.employment_status,
  e.joining_date,
  e.confirmation_date,
  e.photo_url,
  e.tags,
  d.name as department_name,
  d.code as department_code,
  des.title as designation_title,
  des.level as designation_level,
  b.name as branch_name,
  b.city as branch_city,
  m.first_name as manager_first_name,
  m.last_name as manager_last_name,
  m.employee_id as manager_employee_id,
  p.email as user_email,
  p.is_email_verified,
  p.last_login_at
FROM employees e
LEFT JOIN departments d ON d.id = e.department_id
LEFT JOIN designations des ON des.id = e.designation_id
LEFT JOIN branches b ON b.id = e.branch_id
LEFT JOIN employees m ON m.id = e.manager_id
LEFT JOIN profiles p ON p.id = e.user_id
WHERE e.is_deleted = false;

-- ============================================
-- VIEW: attendance_summary
-- ============================================
CREATE OR REPLACE VIEW v_attendance_summary AS
SELECT
  organization_id,
  employee_id,
  date,
  status,
  check_in_at,
  check_out_at,
  total_hours,
  overtime_hours,
  late_minutes
FROM attendance
WHERE is_deleted = false;

-- ============================================
-- VIEW: dashboard_kpis
-- Owner/Admin dashboard aggregated view
-- ============================================
CREATE OR REPLACE VIEW v_dashboard_kpis AS
SELECT
  organization_id,
  COUNT(DISTINCT CASE WHEN employment_status IN ('active', 'probation') THEN id END) as total_employees,
  COUNT(DISTINCT CASE WHEN employment_status IN ('active', 'probation') AND id IN (
    SELECT employee_id FROM attendance WHERE date = CURRENT_DATE AND status IN ('present', 'half_day', 'work_from_home') AND is_deleted = false
  ) THEN id END) as present_today,
  COUNT(DISTINCT CASE WHEN employment_status IN ('active', 'probation') AND id IN (
    SELECT employee_id FROM attendance WHERE date = CURRENT_DATE AND status = 'absent' AND is_deleted = false
  ) THEN id END) as absent_today,
  COUNT(DISTINCT CASE WHEN employment_status IN ('active', 'probation') AND id IN (
    SELECT employee_id FROM leave_applications
    WHERE from_date <= CURRENT_DATE AND to_date >= CURRENT_DATE AND status = 'approved' AND is_deleted = false
  ) THEN id END) as on_leave_today,
  COUNT(DISTINCT CASE WHEN employment_status = 'active' AND id IN (
    SELECT employee_id FROM field_employees WHERE is_active = true AND is_deleted = false
  ) THEN id END) as field_employees_active,
  (SELECT COUNT(*) FROM leads WHERE status NOT IN ('won', 'lost', 'converted') AND is_deleted = false) as active_leads,
  (SELECT COUNT(*) FROM customers WHERE status = 'active' AND is_deleted = false) as active_customers,
  (SELECT COUNT(*) FROM job_openings WHERE status = 'open' AND is_deleted = false) as open_vacancies,
  (SELECT COUNT(*) FROM candidates WHERE status IN ('new', 'screening', 'shortlisted', 'interview_scheduled', 'interviewed', 'selected', 'offered') AND is_deleted = false) as active_candidates,
  (SELECT COUNT(*) FROM tasks WHERE status NOT IN ('completed', 'cancelled') AND is_deleted = false) as pending_tasks,
  (SELECT COUNT(*) FROM field_visits WHERE check_in_at >= CURRENT_DATE AND check_in_at < CURRENT_DATE + INTERVAL '1 day' AND is_deleted = false) as field_visits_today,
  (SELECT COUNT(*) FROM cold_calls WHERE call_started_at >= CURRENT_DATE AND call_started_at < CURRENT_DATE + INTERVAL '1 day' AND is_deleted = false) as cold_calls_today
FROM employees
WHERE is_deleted = false
GROUP BY organization_id;

-- ============================================
-- VIEW: payroll_summary
-- ============================================
CREATE OR REPLACE VIEW v_payroll_summary AS
SELECT
  pr.organization_id,
  pp.id as payroll_period_id,
  pp.name as period_name,
  pp.start_date,
  pp.end_date,
  COUNT(DISTINCT pr.employee_id) as employees_count,
  SUM(pr.gross_salary) as total_gross,
  SUM(pr.total_deductions) as total_deductions,
  SUM(pr.net_salary) as total_net,
  pp.status as period_status
FROM payroll_runs pr
JOIN payroll_periods pp ON pp.id = pr.payroll_period_id
WHERE pr.status <> 'cancelled'
GROUP BY pr.organization_id, pp.id, pp.name, pp.start_date, pp.end_date, pp.status;

-- ============================================
-- VIEW: leave_balance_view
-- ============================================
CREATE OR REPLACE VIEW v_leave_balance_view AS
SELECT
  la.organization_id,
  la.employee_id,
  e.first_name,
  e.last_name,
  e.employee_id as emp_id,
  lt.name as leave_type_name,
  lt.code as leave_type_code,
  la.allocated_days,
  la.used_days,
  la.pending_days,
  la.carried_forward_days,
  (la.allocated_days - la.used_days - la.pending_days + la.carried_forward_days) as available_days,
  la.fiscal_year
FROM leave_allocations la
JOIN employees e ON e.id = la.employee_id
JOIN leave_types lt ON lt.id = la.leave_type_id
WHERE e.is_deleted = false;

-- ============================================
-- VIEW: candidate_pipeline
-- ============================================
CREATE OR REPLACE VIEW v_candidate_pipeline AS
SELECT
  organization_id,
  status as stage,
  COUNT(*) as count
FROM candidates
WHERE is_deleted = false
GROUP BY organization_id, status;

-- ============================================
-- VIEW: crm_pipeline
-- ============================================
CREATE OR REPLACE VIEW v_crm_pipeline AS
SELECT
  organization_id,
  stage,
  COUNT(*) as deal_count,
  SUM(value) as total_value
FROM deals
WHERE is_deleted = false
GROUP BY organization_id, stage;

-- ============================================
-- VIEW: sales_performance
-- ============================================
CREATE OR REPLACE VIEW v_sales_performance AS
SELECT
  organization_id,
  employee_id,
  COUNT(*) FILTER (WHERE activity_type IN ('call', 'cold_call')) as total_calls,
  COUNT(*) FILTER (WHERE activity_type = 'meeting') as total_meetings,
  COUNT(*) FILTER (WHERE completed = true) as completed_activities,
  COUNT(*) FILTER (WHERE activity_type = 'cold_call') as cold_calls,
  SUM(amount) as total_sales_amount
FROM sales_activities
WHERE is_deleted = false
GROUP BY organization_id, employee_id;

-- ============================================
-- VIEW: department_stats
-- ============================================
CREATE OR REPLACE VIEW v_department_stats AS
SELECT
  e.organization_id,
  e.department_id,
  d.name as department_name,
  COUNT(DISTINCT e.id) as total_employees,
  COUNT(DISTINCT CASE WHEN e.employment_status = 'active' THEN e.id END) as active_employees,
  COUNT(DISTINCT CASE WHEN e.employment_status = 'probation' THEN e.id END) as probation_employees,
  COUNT(DISTINCT CASE WHEN e.employment_status IN ('resigned', 'terminated') AND DATE_PART('year', e.resignation_date) = DATE_PART('year', CURRENT_DATE) THEN e.id END) as exits_this_year
FROM employees e
JOIN departments d ON d.id = e.department_id
WHERE e.is_deleted = false
GROUP BY e.organization_id, e.department_id, d.name;

-- ============================================
-- VIEW: task_summary
-- ============================================
CREATE OR REPLACE VIEW v_task_summary AS
SELECT
  organization_id,
  assigned_to as employee_id,
  status,
  COUNT(*) as count
FROM tasks
WHERE is_deleted = false
GROUP BY organization_id, assigned_to, status;

-- ============================================
-- VIEW: expense_summary
-- ============================================
CREATE OR REPLACE VIEW v_expense_summary AS
SELECT
  organization_id,
  employee_id,
  expense_type,
  SUM(amount) as total_amount,
  COUNT(*) as count
FROM expenses
WHERE is_deleted = false
GROUP BY organization_id, employee_id, expense_type;
