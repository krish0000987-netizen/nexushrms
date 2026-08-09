-- ====================================================
-- FILE: 005_triggers.sql
-- Database triggers for auto-updates and audit logging
-- Run this AFTER 004_functions.sql
-- ====================================================

-- ============================================
-- TRIGGER: Auto-update updated_at on common tables
-- ============================================
CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_branches_updated_at BEFORE UPDATE ON branches FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_designations_updated_at BEFORE UPDATE ON designations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON employees FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_attendance_updated_at BEFORE UPDATE ON attendance FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_leave_types_updated_at BEFORE UPDATE ON leave_types FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_leave_applications_updated_at BEFORE UPDATE ON leave_applications FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_salary_components_updated_at BEFORE UPDATE ON salary_components FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_salary_structures_updated_at BEFORE UPDATE ON salary_structures FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_payroll_periods_updated_at BEFORE UPDATE ON payroll_periods FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_payroll_runs_updated_at BEFORE UPDATE ON payroll_runs FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_candidates_updated_at BEFORE UPDATE ON candidates FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_job_requisitions_updated_at BEFORE UPDATE ON job_requisitions FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_job_openings_updated_at BEFORE UPDATE ON job_openings FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_interviews_updated_at BEFORE UPDATE ON interviews FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_goals_updated_at BEFORE UPDATE ON goals FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_appraisals_updated_at BEFORE UPDATE ON appraisals FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_deals_updated_at BEFORE UPDATE ON deals FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_announcements_updated_at BEFORE UPDATE ON announcements FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_cms_pages_updated_at BEFORE UPDATE ON cms_pages FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_vendors_updated_at BEFORE UPDATE ON vendors FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_field_employees_updated_at BEFORE UPDATE ON field_employees FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_field_visits_updated_at BEFORE UPDATE ON field_visits FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_sales_activities_updated_at BEFORE UPDATE ON sales_activities FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_cold_calls_updated_at BEFORE UPDATE ON cold_calls FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_import_jobs_updated_at BEFORE UPDATE ON import_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_export_jobs_updated_at BEFORE UPDATE ON export_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_ai_conversations_updated_at BEFORE UPDATE ON ai_conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_employee_advances_updated_at BEFORE UPDATE ON employee_advances FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_purchase_orders_updated_at BEFORE UPDATE ON purchase_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_sales_orders_updated_at BEFORE UPDATE ON sales_orders FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- TRIGGER: Auto-create profile on user signup
-- ============================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- TRIGGER: Update job_openings application count
-- ============================================
DROP TRIGGER IF EXISTS on_application_insert ON applications;
CREATE TRIGGER on_application_insert
  AFTER INSERT ON applications
  FOR EACH ROW EXECUTE FUNCTION update_application_count();

DROP TRIGGER IF EXISTS on_application_delete ON applications;
CREATE TRIGGER on_application_delete
  AFTER DELETE ON applications
  FOR EACH ROW EXECUTE FUNCTION update_application_count();

-- ============================================
-- TRIGGER: Update filled positions on candidate join
-- ============================================
DROP TRIGGER IF EXISTS on_candidate_join ON applications;
CREATE TRIGGER on_candidate_join
  AFTER UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION update_filled_positions();

-- ============================================
-- TRIGGER: Audit on employee changes
-- ============================================
CREATE OR REPLACE FUNCTION audit_employee_changes()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
BEGIN
  v_user_id := auth.uid();

  IF TG_OP = 'INSERT' THEN
    PERFORM log_audit(
      NEW.organization_id, v_user_id, 'create', 'employee', NEW.id,
      NEW.first_name || ' ' || COALESCE(NEW.last_name, ''),
      NULL, to_jsonb(NEW.*)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM log_audit(
      NEW.organization_id, v_user_id, 'update', 'employee', NEW.id,
      NEW.first_name || ' ' || COALESCE(NEW.last_name, ''),
      to_jsonb(OLD.*), to_jsonb(NEW.*)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS audit_employee_changes_trigger ON employees;
CREATE TRIGGER audit_employee_changes_trigger
  AFTER INSERT OR UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION audit_employee_changes();

-- ============================================
-- TRIGGER: Audit on payroll changes
-- ============================================
CREATE OR REPLACE FUNCTION audit_payroll_changes()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
BEGIN
  v_user_id := auth.uid();
  SELECT organization_id INTO v_org_id FROM payroll_periods WHERE id = NEW.payroll_period_id;

  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    PERFORM log_audit(
      v_org_id, v_user_id, CASE WHEN TG_OP = 'INSERT' THEN 'create' ELSE 'update' END,
      'payroll_run', NEW.id,
      'Payroll - ' || NEW.employee_id,
      CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD.*) ELSE NULL END,
      to_jsonb(NEW.*),
      '{"payroll_period_id": "' || NEW.payroll_period_id || '"}'
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS audit_payroll_trigger ON payroll_runs;
CREATE TRIGGER audit_payroll_trigger
  AFTER INSERT OR UPDATE ON payroll_runs
  FOR EACH ROW EXECUTE FUNCTION audit_payroll_changes();

-- ============================================
-- TRIGGER: Audit on role/permission changes
-- ============================================
CREATE OR REPLACE FUNCTION audit_role_changes()
RETURNS TRIGGER AS $$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
BEGIN
  v_user_id := auth.uid();

  IF TG_OP = 'INSERT' THEN
    SELECT organization_id INTO v_org_id FROM roles WHERE id = NEW.role_id;
    PERFORM log_audit(v_org_id, v_user_id, 'permission_change', 'role_permission', NEW.id, 'Role Permission', NULL, to_jsonb(NEW.*));
  ELSIF TG_OP = 'DELETE' THEN
    SELECT organization_id INTO v_org_id FROM roles WHERE id = OLD.role_id;
    PERFORM log_audit(v_org_id, v_user_id, 'permission_change', 'role_permission', OLD.id, 'Role Permission', to_jsonb(OLD.*), NULL);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS audit_role_permission_trigger ON role_permissions;
CREATE TRIGGER audit_role_permission_trigger
  AFTER INSERT OR DELETE ON role_permissions
  FOR EACH ROW EXECUTE FUNCTION audit_role_changes();

-- ============================================
-- TRIGGER: Update invoice payment status
-- ============================================
CREATE OR REPLACE FUNCTION update_invoice_payment_status()
RETURNS TRIGGER AS $$
DECLARE
  v_paid NUMERIC(12,2);
  v_total NUMERIC(12,2);
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    SELECT COALESCE(SUM(amount), 0) INTO v_paid
    FROM payments WHERE invoice_id = COALESCE(NEW.invoice_id, OLD.invoice_id);

    SELECT total_amount INTO v_total
    FROM invoices WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);

    IF v_paid >= v_total THEN
      UPDATE invoices SET status = 'paid', paid_amount = v_paid WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
    ELSIF v_paid > 0 THEN
      UPDATE invoices SET status = 'partial', paid_amount = v_paid WHERE id = COALESCE(NEW.invoice_id, OLD.invoice_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_invoice_payment ON payments;
CREATE TRIGGER update_invoice_payment
  AFTER INSERT OR UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_invoice_payment_status();
