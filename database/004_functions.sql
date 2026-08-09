-- ====================================================
-- FILE: 004_functions.sql
-- Database utility functions, triggers, and stored procedures
-- Run this AFTER 003_indexes.sql
-- ====================================================

-- ============================================
-- FUNCTION: update_updated_at
-- Auto-update updated_at timestamps
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: create_profile_on_signup
-- Create profile when a new user signs up via Supabase Auth
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, organization_id, first_name, last_name)
  VALUES (
    NEW.id,
    NEW.email,
    (SELECT id FROM public.organizations LIMIT 1),
    COALESCE(NEW.raw_user_meta_data->>'first_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- FUNCTION: calculate_attendance_stats
-- Calculate attendance stats for an employee in a given period
-- ============================================
CREATE OR REPLACE FUNCTION get_employee_attendance_stats(
  p_employee_id UUID,
  p_organization_id UUID,
  p_start_date DATE,
  p_end_date DATE
)
RETURNS TABLE (
  total_days BIGINT,
  present_days BIGINT,
  absent_days BIGINT,
  half_day_days BIGINT,
  leave_days BIGINT,
  holiday_days BIGINT,
  wfh_days BIGINT,
  late_days BIGINT,
  total_overtime_hours NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_days,
    COUNT(CASE WHEN status = 'present' THEN 1 END)::BIGINT as present_days,
    COUNT(CASE WHEN status = 'absent' THEN 1 END)::BIGINT as absent_days,
    COUNT(CASE WHEN status = 'half_day' THEN 1 END)::BIGINT as half_day_days,
    COUNT(CASE WHEN status = 'leave' THEN 1 END)::BIGINT as leave_days,
    COUNT(CASE WHEN status = 'holiday' THEN 1 END)::BIGINT as holiday_days,
    COUNT(CASE WHEN status = 'work_from_home' THEN 1 END)::BIGINT as wfh_days,
    COUNT(CASE WHEN late_minutes > 0 THEN 1 END)::BIGINT as late_days,
    COALESCE(SUM(overtime_hours), 0) as total_overtime_hours
  FROM attendance
  WHERE employee_id = p_employee_id
    AND organization_id = p_organization_id
    AND date BETWEEN p_start_date AND p_end_date
    AND is_deleted = false;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- FUNCTION: get_leave_balance
-- ============================================
CREATE OR REPLACE FUNCTION get_employee_leave_balance(
  p_employee_id UUID,
  p_organization_id UUID,
  p_leave_type_id UUID,
  p_fiscal_year TEXT DEFAULT '2025-26'
)
RETURNS TABLE (
  allocated NUMERIC,
  used NUMERIC,
  pending NUMERIC,
  carried_forward NUMERIC,
  available NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    la.allocated_days,
    la.used_days,
    la.pending_days,
    la.carried_forward_days,
    (la.allocated_days - la.used_days - la.pending_days + la.carried_forward_days) as available
  FROM leave_allocations la
  WHERE la.employee_id = p_employee_id
    AND la.organization_id = p_organization_id
    AND la.leave_type_id = p_leave_type_id
    AND la.fiscal_year = p_fiscal_year
    AND la.allocated_days - la.used_days - la.pending_days + la.carried_forward_days >= 0;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- FUNCTION: calculate_payroll_run
-- Calculate payroll for an employee for a given period
-- ============================================
CREATE OR REPLACE FUNCTION calculate_employee_payroll(
  p_organization_id UUID,
  p_employee_id UUID,
  p_payroll_period_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_assignment RECORD;
  v_attendances RECORD;
  v_leave_days NUMERIC := 0;
  v_overtime_hours NUMERIC := 0;
  v_working_days INTEGER := 0;
  v_present_days INTEGER := 0;
  v_loss_of_pay_days INTEGER := 0;
  v_earnings JSONB := '[]'::JSONB;
  v_deductions JSONB := '[]'::JSONB;
  v_employer_contributions JSONB := '[]'::JSONB;
  v_gross NUMERIC(12,2) := 0;
  v_total_deductions NUMERIC(12,2) := 0;
  v_net NUMERIC(12,2) := 0;
  v_ot_amount NUMERIC(12,2) := 0;
  v_basic NUMERIC(12,2) := 0;
  v_comp RECORD;
  v_period RECORD;
BEGIN
  -- Get payroll period
  SELECT * INTO v_period FROM payroll_periods WHERE id = p_payroll_period_id;

  IF v_period.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Payroll period not found');
  END IF;

  -- Get salary assignment
  SELECT * INTO v_assignment
  FROM employee_salary_assignments
  WHERE employee_id = p_employee_id
    AND organization_id = p_organization_id
    AND is_active = true
    AND effective_from <= v_period.start_date
  ORDER BY effective_from DESC
  LIMIT 1;

  IF v_assignment.id IS NULL THEN
    RETURN jsonb_build_object('error', 'No active salary assignment found');
  END IF;

  -- Calculate attendance
  SELECT
    COUNT(*) INTO v_working_days
  FROM attendance
  WHERE employee_id = p_employee_id
    AND organization_id = p_organization_id
    AND date BETWEEN v_period.start_date AND v_period.end_date
    AND status IN ('present', 'half_day', 'work_from_home')
    AND is_deleted = false;

  SELECT
    COUNT(*),
    SUM(overtime_hours),
    COALESCE(SUM(breakfast_days), 0) + COALESCE(SUM(lunch_days), 0)
  INTO
    v_present_days,
    v_overtime_hours,
    v_leave_days
  FROM attendance
  WHERE employee_id = p_employee_id
    AND organization_id = p_organization_id
    AND date BETWEEN v_period.start_date AND v_period.end_date
    AND status NOT IN ('absent', 'weekend')
    AND is_deleted = false;

  v_working_days := COALESCE(v_working_days, 0);
  v_present_days := COALESCE(v_present_days, 0);
  v_overtime_hours := COALESCE(v_overtime_hours, 0);
  v_leave_days := COALESCE(v_leave_days, 0);

  -- Calculate loss of pay
  v_loss_of_pay_days := GREATEST(0, v_working_days - v_present_days);

  -- Build earnings
  FOR v_comp IN
    SELECT ssc.*, sc.name, sc.component_type, sc.code
    FROM salary_structure_components ssc
    JOIN salary_components sc ON sc.id = ssc.salary_component_id
    WHERE ssc.salary_structure_id = v_assignment.salary_structure_id
      AND ssc.is_active = true
      AND sc.component_type = 'earning'
    ORDER BY ssc.display_order
  LOOP
    v_earnings := v_earnings || jsonb_build_object(
      'component_id', v_comp.salary_component_id,
      'name', v_comp.name,
      'code', v_comp.code,
      'amount', CASE
        WHEN v_comp.calculation_type = 'fixed' THEN COALESCE(v_comp.amount, 0)
        WHEN v_comp.calculation_type = 'percentage_of_basic' THEN COALESCE(v_assignment.gross_salary * 0.4 * v_comp.percentage / 100, 0)
        ELSE COALESCE(v_comp.amount, 0)
      END
    );
  END LOOP;

  -- Add overtime earnings
  IF v_overtime_hours > 0 THEN
    v_ot_amount := ROUND(v_assignment.gross_salary / 200 * v_overtime_hours, 2);
    v_earnings := v_earnings || jsonb_build_object(
      'name', 'Overtime',
      'code', 'OT',
      'amount', v_ot_amount
    );
  END IF;

  -- Calculate gross
  SELECT COALESCE(SUM((item->>'amount')::numeric), 0) INTO v_gross FROM jsonb_array_elements(v_earnings) AS item;

  -- Build deductions
  FOR v_comp IN
    SELECT ssc.*, sc.name, sc.component_type, sc.code
    FROM salary_structure_components ssc
    JOIN salary_components sc ON sc.id = ssc.salary_component_id
    WHERE ssc.salary_structure_id = v_assignment.salary_structure_id
      AND ssc.is_active = true
      AND sc.component_type = 'deduction'
    ORDER BY ssc.display_order
  LOOP
    v_deductions := v_deductions || jsonb_build_object(
      'component_id', v_comp.salary_component_id,
      'name', v_comp.name,
      'code', v_comp.code,
      'amount', CASE
        WHEN v_comp.calculation_type = 'fixed' THEN COALESCE(v_comp.amount, 0)
        WHEN v_comp.calculation_type = 'percentage_of_basic' THEN COALESCE(v_assignment.gross_salary * 0.4 * v_comp.percentage / 100, 0)
        ELSE COALESCE(v_comp.amount, 0)
      END
    );
  END LOOP;

  -- Add loss of pay deduction
  IF v_loss_of_pay_days > 0 THEN
    v_deductions := v_deductions || jsonb_build_object(
      'name', 'Loss of Pay',
      'code', 'LOP',
      'amount', ROUND(v_gross / v_working_days * v_loss_of_pay_days, 2)
    );
  END IF;

  -- Calculate total deductions
  SELECT COALESCE(SUM((item->>'amount')::numeric), 0) INTO v_total_deductions FROM jsonb_array_elements(v_deductions) AS item;
  v_net := GREATEST(0, v_gross - v_total_deductions);

  RETURN jsonb_build_object(
    'gross_salary', v_gross,
    'earnings', v_earnings,
    'deductions', v_deductions,
    'employer_contributions', v_employer_contributions,
    'total_deductions', v_total_deductions,
    'net_salary', v_net,
    'working_days', v_working_days,
    'present_days', v_present_days,
    'leave_days', v_leave_days,
    'overtime_hours', v_overtime_hours,
    'overtime_amount', v_ot_amount,
    'loss_of_pay_days', v_loss_of_pay_days
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: update_application_count
-- Update job opening application count
-- ============================================
CREATE OR REPLACE FUNCTION update_application_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE job_openings
    SET application_count = application_count + 1
    WHERE id = NEW.job_opening_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE job_openings
    SET application_count = GREATEST(0, application_count - 1)
    WHERE id = OLD.job_opening_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: update_filled_positions
-- Update job requisition filled positions when candidate joins
-- ============================================
CREATE OR REPLACE FUNCTION update_filled_positions()
RETURNS TRIGGER AS $$
DECLARE
  v_requisition_id UUID;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status = 'joined' AND OLD.status != 'joined' THEN
    SELECT job_opening_id INTO v_requisition_id FROM applications WHERE candidate_id = NEW.candidate_id LIMIT 1;
    IF v_requisition_id IS NOT NULL THEN
      UPDATE job_requisitions
      SET filled_positions = filled_positions + 1
      WHERE id = (SELECT requisition_id FROM job_openings WHERE id = v_requisition_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: log_audit
-- Generic audit logging function
-- ============================================
CREATE OR REPLACE FUNCTION log_audit(
  p_organization_id UUID,
  p_user_id UUID,
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_entity_name TEXT DEFAULT NULL,
  p_old_values JSONB DEFAULT NULL,
  p_new_values JSONB DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO audit_logs (
    organization_id, user_id, action, entity_type, entity_id,
    entity_name, old_values, new_values, metadata
  )
  VALUES (
    p_organization_id, p_user_id, p_action, p_entity_type, p_entity_id,
    p_entity_name, p_old_values, p_new_values, p_metadata
  );
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- FUNCTION: generate_employee_id
-- Auto-generate employee ID
-- ============================================
CREATE OR REPLACE FUNCTION generate_employee_id(p_organization_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_org TEXT;
  v_count BIGINT;
  v_next BIGINT;
BEGIN
  SELECT UPPER(LEFT(REPLACE(slug, '-', ''), 4)) INTO v_org FROM organizations WHERE id = p_organization_id;
  IF v_org IS NULL THEN
    v_org := 'ORG';
  END IF;
  SELECT COUNT(*) INTO v_count FROM employees WHERE organization_id = p_organization_id;
  v_next := v_count + 1;
  RETURN v_org || '-' || LPAD(v_next::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;
