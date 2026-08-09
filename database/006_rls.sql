-- ====================================================
-- FILE: 006_rls.sql
-- Row Level Security (RLS) policies for all tables
-- Run this AFTER 005_triggers.sql
-- ====================================================
--
-- IMPORTANT: After creating these policies, enable RLS on each table:
-- ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;
--
-- The application must use Supabase Auth with JWT tokens.
-- All queries go through RLS which enforces organization-level
-- and role-based access automatically.
-- ====================================================

-- ============================================
-- Helper function to get user's organization
-- NOTE: SECURITY DEFINER so the inner profiles lookup bypasses RLS.
-- Without it, the profiles policy "Admins view org profiles" calls
-- this function again -> infinite recursion (stack depth limit).
-- ============================================
CREATE OR REPLACE FUNCTION public.user_organization_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id FROM profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- ============================================
-- Helper: current user's employee record id
-- SECURITY DEFINER so policies can reference it without
-- re-entering RLS on the employees table.
-- ============================================
CREATE OR REPLACE FUNCTION public.current_employee_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM employees WHERE user_id = auth.uid() AND is_deleted = false LIMIT 1;
$$;

-- ============================================
-- Helper function to check if user has a role in org
-- ============================================
CREATE OR REPLACE FUNCTION public.has_role(p_role_slug TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN roles r ON r.id = ur.role_id
    WHERE ur.user_id = auth.uid()
      AND r.slug = p_role_slug
      AND ur.is_active = true
      AND r.is_active = true
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- Helper function to check permission
-- ============================================
CREATE OR REPLACE FUNCTION public.has_permission(p_module TEXT, p_action TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN role_permissions rp ON rp.role_id = ur.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = auth.uid()
      AND ur.is_active = true
      AND p.module = p_module
      AND p.action = p_action
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- Enable RLS on all tables
-- ============================================
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE designations ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_bank_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE salary_structure_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_salary_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslips ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslip_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE pf_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE esi_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE professional_tax_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_education ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidate_experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_requisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_openings ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE interview_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE performance_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE appraisals ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE cold_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE field_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE cms_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE export_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_tool_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- ========== organizations ==========
CREATE POLICY "Users view own organization" ON organizations FOR SELECT USING (id = public.user_organization_id());
CREATE POLICY "Owners update own organization" ON organizations FOR UPDATE USING (public.has_role('owner') AND id = public.user_organization_id());
CREATE POLICY "Owners insert organization" ON organizations FOR INSERT WITH CHECK (true);

-- ========== branches ==========
CREATE POLICY "Users view org branches" ON branches FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Admins manage branches" ON branches FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());

-- ========== departments ==========
CREATE POLICY "Users view org departments" ON departments FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Admins manage departments" ON departments FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());

-- ========== designations ==========
CREATE POLICY "Users view org designations" ON designations FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Admins manage designations" ON designations FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());

-- ========== roles ==========
CREATE POLICY "Users view org roles" ON roles FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Admins manage roles" ON roles FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());

-- ========== permissions ==========
CREATE POLICY "Users view permissions" ON permissions FOR SELECT USING (true);
CREATE POLICY "Admins manage permissions" ON permissions FOR ALL USING (public.has_role('admin'));

-- ========== role_permissions ==========
CREATE POLICY "Admins view role permissions" ON role_permissions FOR SELECT USING (EXISTS (SELECT 1 FROM roles WHERE id = role_permissions.role_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Admins manage role permissions" ON role_permissions FOR ALL USING (EXISTS (SELECT 1 FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE r.id = role_permissions.role_id AND ur.user_id = auth.uid() AND ur.is_active = true));

-- ========== user_roles ==========
CREATE POLICY "Users view own roles" ON user_roles FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Admins view org roles" ON user_roles FOR SELECT USING (EXISTS (SELECT 1 FROM roles WHERE id = role_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Admins manage user roles" ON user_roles FOR ALL USING (EXISTS (SELECT 1 FROM roles WHERE id = role_id AND organization_id = public.user_organization_id() AND public.has_role('admin')));

-- ========== profiles ==========
CREATE POLICY "Users view own profile" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users update own profile" ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "Admins view org profiles" ON profiles FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Admins manage profiles" ON profiles FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());

-- ========== employees ==========
CREATE POLICY "Users view own employee record" ON employees FOR SELECT USING (user_id = auth.uid() AND is_deleted = false);
CREATE POLICY "Users update own employee record" ON employees FOR UPDATE USING (user_id = auth.uid());
CREATE POLICY "HR/Admin view org employees" ON employees FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('hr_manager')));
DROP POLICY IF EXISTS "Managers view team employees" ON employees;
CREATE POLICY "Managers view team employees" ON employees FOR SELECT USING (
  organization_id = public.user_organization_id() AND is_deleted = false AND
  (manager_id = public.current_employee_id() OR public.has_role('admin') OR public.has_role('hr') OR public.has_role('hr_manager'))
);
CREATE POLICY "HR/Admin manage employees" ON employees FOR ALL USING (public.has_role('admin') AND organization_id = public.user_organization_id());
CREATE POLICY "HR manage employees" ON employees FOR INSERT WITH CHECK (public.has_role('hr') AND organization_id = public.user_organization_id());
CREATE POLICY "HR update employees" ON employees FOR UPDATE USING (public.has_role('hr') AND organization_id = public.user_organization_id());

-- ========== employee_documents ==========
CREATE POLICY "Users view own documents" ON employee_documents FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_documents.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view employee docs" ON employee_documents FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_documents.employee_id AND organization_id = public.user_organization_id()));
CREATE POLICY "HR/Admin manage employee docs" ON employee_documents FOR ALL USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_documents.employee_id AND organization_id = public.user_organization_id() AND public.has_role('hr')));

-- ========== employee_bank_details ==========
CREATE POLICY "Users view own bank details" ON employee_bank_details FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_bank_details.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view bank details" ON employee_bank_details FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_bank_details.employee_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Payroll manage bank details" ON employee_bank_details FOR ALL USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_bank_details.employee_id AND organization_id = public.user_organization_id() AND (public.has_role('payroll') OR public.has_role('payroll_manager') OR public.has_role('admin'))));

-- ========== attendance ==========
CREATE POLICY "Users view own attendance" ON attendance FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = attendance.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view org attendance" ON attendance FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_permission('attendance', 'read'));
CREATE POLICY "HR/Admin manage attendance" ON attendance FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('attendance', 'manage'));
CREATE POLICY "Employees check in" ON attendance FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND EXISTS (SELECT 1 FROM employees WHERE id = attendance.employee_id AND user_id = auth.uid()));
CREATE POLICY "Employees update own attendance" ON attendance FOR UPDATE USING (EXISTS (SELECT 1 FROM employees WHERE id = attendance.employee_id AND user_id = auth.uid()));

-- ========== leave_types ==========
CREATE POLICY "Users view leave types" ON leave_types FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "HR manage leave types" ON leave_types FOR ALL USING (public.has_permission('leave', 'manage') AND organization_id = public.user_organization_id());

-- ========== leave_policies ==========
CREATE POLICY "Users view leave policies" ON leave_policies FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "HR manage leave policies" ON leave_policies FOR ALL USING (public.has_permission('leave', 'manage') AND organization_id = public.user_organization_id());

-- ========== leave_allocations ==========
CREATE POLICY "Users view own leave balance" ON leave_allocations FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = leave_allocations.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR view org leave allocations" ON leave_allocations FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_permission('leave', 'read'));
CREATE POLICY "HR manage leave allocations" ON leave_allocations FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('leave', 'manage'));

-- ========== leave_applications ==========
CREATE POLICY "Users view own leave applications" ON leave_applications FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = leave_applications.employee_id AND user_id = auth.uid()));
CREATE POLICY "Users create own leave applications" ON leave_applications FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND EXISTS (SELECT 1 FROM employees WHERE id = leave_applications.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Managers view org leave apps" ON leave_applications FOR SELECT USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('manager')));
CREATE POLICY "HR/Managers manage leave apps" ON leave_applications FOR UPDATE USING (organization_id = public.user_organization_id() AND public.has_permission('leave', 'approve'));

-- ========== holidays ==========
CREATE POLICY "Users view holidays" ON holidays FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "HR manage holidays" ON holidays FOR ALL USING (public.has_permission('leave', 'manage') AND organization_id = public.user_organization_id());

-- ========== salary_components ==========
CREATE POLICY "Users view salary components" ON salary_components FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Payroll manage salary components" ON salary_components FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== salary_structures ==========
CREATE POLICY "Users view salary structures" ON salary_structures FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Payroll manage salary structures" ON salary_structures FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== salary_structure_components ==========
CREATE POLICY "Users view SSC" ON salary_structure_components FOR SELECT USING (EXISTS (SELECT 1 FROM salary_structures WHERE id = salary_structure_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Payroll manage SSC" ON salary_structure_components FOR ALL USING (EXISTS (SELECT 1 FROM salary_structures WHERE id = salary_structure_id AND organization_id = public.user_organization_id() AND public.has_permission('payroll', 'manage')));

-- ========== employee_salary_assignments ==========
CREATE POLICY "Users view own salary" ON employee_salary_assignments FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = employee_salary_assignments.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view salary assignments" ON employee_salary_assignments FOR SELECT USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('payroll')));
CREATE POLICY "Payroll manage salary assignments" ON employee_salary_assignments FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== payroll_periods ==========
CREATE POLICY "Users view payroll periods" ON payroll_periods FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Payroll manage payroll periods" ON payroll_periods FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== payroll_runs ==========
CREATE POLICY "Users view own payroll" ON payroll_runs FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = payroll_runs.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view payroll runs" ON payroll_runs FOR SELECT USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('payroll')));
CREATE POLICY "Payroll manage payroll runs" ON payroll_runs FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== payslips ==========
CREATE POLICY "Users view own payslip" ON payslips FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = payslips.employee_id AND user_id = auth.uid()));
CREATE POLICY "HR/Admin view payslips" ON payslips FOR SELECT USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('payroll')));
CREATE POLICY "Payroll manage payslips" ON payslips FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== payslip_items ==========
CREATE POLICY "Users view own payslip items" ON payslip_items FOR SELECT USING (EXISTS (SELECT 1 FROM payslips WHERE id = payslip_id AND EXISTS (SELECT 1 FROM employees WHERE id = payslips.employee_id AND user_id = auth.uid())));
CREATE POLICY "HR/Admin view payslip items" ON payslip_items FOR SELECT USING (EXISTS (SELECT 1 FROM payslips WHERE id = payslip_id AND organization_id = public.user_organization_id()));

-- ========== tax_rules, pf_rules, esi_rules, professional_tax_rules ==========
CREATE POLICY "Users view payroll rules" ON tax_rules FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Users view pf rules" ON pf_rules FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Users view esi rules" ON esi_rules FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Users view pt rules" ON professional_tax_rules FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true);
CREATE POLICY "Payroll manage payroll rules" ON tax_rules FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());
CREATE POLICY "Payroll manage pf rules" ON pf_rules FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());
CREATE POLICY "Payroll manage esi rules" ON esi_rules FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());
CREATE POLICY "Payroll manage pt rules" ON professional_tax_rules FOR ALL USING (public.has_permission('payroll', 'manage') AND organization_id = public.user_organization_id());

-- ========== candidates ==========
CREATE POLICY "Users view candidates" ON candidates FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Recruiters manage candidates" ON candidates FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter') OR public.has_role('hr_manager')));

-- ========== candidate_documents ==========
CREATE POLICY "Users view candidate docs" ON candidate_documents FOR SELECT USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Recruiters manage candidate docs" ON candidate_documents FOR ALL USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter'))));

-- ========== candidate_education ==========
CREATE POLICY "Users view candidate education" ON candidate_education FOR SELECT USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Recruiters manage candidate education" ON candidate_education FOR ALL USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter'))));

-- ========== candidate_experience ==========
CREATE POLICY "Users view candidate experience" ON candidate_experience FOR SELECT USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Recruiters manage candidate experience" ON candidate_experience FOR ALL USING (EXISTS (SELECT 1 FROM candidates WHERE id = candidate_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter'))));

-- ========== job_requisitions ==========
CREATE POLICY "Users view job reqs" ON job_requisitions FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "HR/Admin manage job reqs" ON job_requisitions FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('hr_manager')));

-- ========== job_openings ==========
CREATE POLICY "Users view job openings" ON job_openings FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "HR/Admin manage job openings" ON job_openings FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('hr_manager')));

-- ========== applications ==========
CREATE POLICY "Users view applications" ON applications FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Recruiters manage applications" ON applications FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter') OR public.has_role('hr_manager')));

-- ========== interviews ==========
CREATE POLICY "Users view interviews" ON interviews FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Recruiters manage interviews" ON interviews FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('recruiter') OR public.has_role('hr_manager')));

-- ========== interview_feedback ==========
CREATE POLICY "Users view feedback" ON interview_feedback FOR SELECT USING (EXISTS (SELECT 1 FROM interviews WHERE id = interview_id AND organization_id = public.user_organization_id()));
CREATE POLICY "Interviewers submit feedback" ON interview_feedback FOR INSERT WITH CHECK (interviewer_id = auth.uid());

-- ========== offers ==========
CREATE POLICY "Users view offers" ON offers FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "HR manage offers" ON offers FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr') OR public.has_role('hr_manager')));

-- ========== goals ==========
CREATE POLICY "Users view own goals" ON goals FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = goals.employee_id AND user_id = auth.uid()));
CREATE POLICY "Managers view team goals" ON goals FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_permission('pms', 'read'));
CREATE POLICY "HR/Managers manage goals" ON goals FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('pms', 'manage'));

-- ========== performance_cycles ==========
CREATE POLICY "Users view perf cycles" ON performance_cycles FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "HR manage perf cycles" ON performance_cycles FOR ALL USING (public.has_permission('pms', 'manage') AND organization_id = public.user_organization_id());

-- ========== appraisals ==========
CREATE POLICY "Users view own appraisals" ON appraisals FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = appraisals.employee_id AND user_id = auth.uid()));
CREATE POLICY "Reviewers view assigned appraisals" ON appraisals FOR SELECT USING (reviewer_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "HR view org appraisals" ON appraisals FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_permission('pms', 'read'));
CREATE POLICY "HR manage appraisals" ON appraisals FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('pms', 'manage'));

-- ========== leads ==========
CREATE POLICY "Users view assigned leads" ON leads FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false AND (assigned_to = auth.uid() OR public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager')));
CREATE POLICY "CRM users manage leads" ON leads FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager') OR public.has_role('crm_executive')));

-- ========== customers ==========
CREATE POLICY "Users view assigned customers" ON customers FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "CRM users manage customers" ON customers FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager') OR public.has_role('crm_executive')));

-- ========== contacts ==========
CREATE POLICY "Users view customer contacts" ON contacts FOR SELECT USING (EXISTS (SELECT 1 FROM customers WHERE id = customer_id AND organization_id = public.user_organization_id()));
CREATE POLICY "CRM users manage contacts" ON contacts FOR ALL USING (EXISTS (SELECT 1 FROM customers WHERE id = customer_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager') OR public.has_role('crm_executive'))));

-- ========== deals ==========
CREATE POLICY "Users view assigned deals" ON deals FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "CRM users manage deals" ON deals FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager') OR public.has_role('crm_executive')));

-- ========== crm_activities ==========
CREATE POLICY "Users view assigned activities" ON crm_activities FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Users view own activities" ON crm_activities FOR SELECT USING (created_by = auth.uid() OR assigned_to = auth.uid());
CREATE POLICY "Users create activities" ON crm_activities FOR INSERT WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users update own activities" ON crm_activities FOR UPDATE USING (organization_id = public.user_organization_id() AND (created_by = auth.uid() OR assigned_to = auth.uid()));

-- ========== cold_calls ==========
CREATE POLICY "Users view own cold calls" ON cold_calls FOR SELECT USING (employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Managers view team cold calls" ON cold_calls FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('sales_manager'));
CREATE POLICY "Users create cold calls" ON cold_calls FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));

-- ========== tasks ==========
CREATE POLICY "Users view assigned tasks" ON tasks FOR SELECT USING (assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid()) OR organization_id = public.user_organization_id());
CREATE POLICY "Users view created tasks" ON tasks FOR SELECT USING (assigned_by = auth.uid());
CREATE POLICY "Users create tasks" ON tasks FOR INSERT WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users update own tasks" ON tasks FOR UPDATE USING (assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Admins/HR manage tasks" ON tasks FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr')));

-- ========== expenses ==========
CREATE POLICY "Users view own expenses" ON expenses FOR SELECT USING (employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Users create own expenses" ON expenses FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Managers view team expenses" ON expenses FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('sales_manager'));
CREATE POLICY "Managers approve expenses" ON expenses FOR UPDATE USING (organization_id = public.user_organization_id() AND public.has_role('admin'));

-- ========== employee_advances ==========
CREATE POLICY "Users view own advances" ON employee_advances FOR SELECT USING (employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Users create own advances" ON employee_advances FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Admins view advances" ON employee_advances FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('admin'));
CREATE POLICY "Admins manage advances" ON employee_advances FOR ALL USING (organization_id = public.user_organization_id() AND public.has_role('admin'));

-- ========== announcements ==========
CREATE POLICY "Users view active announcements" ON announcements FOR SELECT USING (organization_id = public.user_organization_id() AND is_active = true AND is_deleted = false);
CREATE POLICY "HR manage announcements" ON announcements FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr')));

-- ========== announcement_reads ==========
CREATE POLICY "Users view own reads" ON announcement_reads FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Users mark as read" ON announcement_reads FOR INSERT WITH CHECK (user_id = auth.uid());

-- ========== products ==========
CREATE POLICY "Users view products" ON products FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "ERP users manage products" ON products FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager')));

-- ========== product_categories ==========
CREATE POLICY "Users view categories" ON product_categories FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "ERP users manage categories" ON product_categories FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager')));

-- ========== vendors ==========
CREATE POLICY "Users view vendors" ON vendors FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "ERP users manage vendors" ON vendors FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager') OR public.has_role('accountant')));

-- ========== inventory ==========
CREATE POLICY "Users view inventory" ON inventory FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "ERP users manage inventory" ON inventory FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager') OR public.has_role('accountant')));

-- ========== stock_movements ==========
CREATE POLICY "Users view stock movements" ON stock_movements FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "ERP users manage stock" ON stock_movements FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager')));

-- ========== purchase_orders ==========
CREATE POLICY "Users view purchase orders" ON purchase_orders FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "ERP users manage purchase orders" ON purchase_orders FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('operations_manager') OR public.has_role('accountant')));

-- ========== sales_orders ==========
CREATE POLICY "Users view sales orders" ON sales_orders FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "CRM/ERP users manage sales orders" ON sales_orders FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager') OR public.has_role('operations_manager')));

-- ========== invoices ==========
CREATE POLICY "Users view invoices" ON invoices FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Accountants manage invoices" ON invoices FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('accountant') OR public.has_role('sales_manager')));

-- ========== payments ==========
CREATE POLICY "Users view payments" ON payments FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Accountants manage payments" ON payments FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('accountant')));

-- ========== field_employees ==========
CREATE POLICY "Users view field employees" ON field_employees FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "Sales managers manage field employees" ON field_employees FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('field_sales_manager')));
CREATE POLICY "Field employees view own record" ON field_employees FOR SELECT USING (EXISTS (SELECT 1 FROM employees WHERE id = field_employees.employee_id AND user_id = auth.uid()));

-- ========== field_locations ==========
CREATE POLICY "Field employees own locations" ON field_locations FOR SELECT USING (EXISTS (SELECT 1 FROM field_employees WHERE id = field_locations.field_employee_id AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())));
CREATE POLICY "Managers view team locations" ON field_locations FOR SELECT USING (EXISTS (SELECT 1 FROM field_employees WHERE id = field_locations.field_employee_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('field_sales_manager'))));
CREATE POLICY "Field employees create locations" ON field_locations FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM field_employees WHERE id = field_employee_id AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())));

-- ========== field_visits ==========
CREATE POLICY "Users view own field visits" ON field_visits FOR SELECT USING (EXISTS (SELECT 1 FROM field_employees WHERE id = field_visits.field_employee_id AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())));
CREATE POLICY "Managers view team visits" ON field_visits FOR SELECT USING (EXISTS (SELECT 1 FROM field_employees WHERE id = field_visits.field_employee_id AND organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('field_sales_manager'))));
CREATE POLICY "Field employees manage visits" ON field_visits FOR ALL USING (EXISTS (SELECT 1 FROM field_employees WHERE id = field_employee_id AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())));

-- ========== sales_activities ==========
CREATE POLICY "Users view own sales activities" ON sales_activities FOR SELECT USING (employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Users create sales activities" ON sales_activities FOR INSERT WITH CHECK (organization_id = public.user_organization_id() AND employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Users update own sales activities" ON sales_activities FOR UPDATE USING (employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid()));
CREATE POLICY "Managers view team activities" ON sales_activities FOR SELECT USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('sales_manager') OR public.has_role('crm_manager')));

-- ========== cms_pages ==========
CREATE POLICY "Users view published pages" ON cms_pages FOR SELECT USING (organization_id = public.user_organization_id() AND status = 'published' AND is_deleted = false);
CREATE POLICY "HR manage CMS pages" ON cms_pages FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('cms', 'manage'));

-- ========== documents ==========
CREATE POLICY "Users view public docs" ON documents FOR SELECT USING (is_public = true AND organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "Users view authorized docs" ON documents FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false AND (public.has_role('admin') OR public.has_role('hr') OR auth.uid() = ANY(access_roles)));
CREATE POLICY "HR manage documents" ON documents FOR ALL USING (organization_id = public.user_organization_id() AND public.has_permission('cms', 'manage'));

-- ========== notifications ==========
CREATE POLICY "Users view own notifications" ON notifications FOR SELECT USING (user_id = auth.uid() AND is_deleted = false);
CREATE POLICY "System creates notifications" ON notifications FOR INSERT WITH CHECK (organization_id = public.user_organization_id());
CREATE POLICY "Users update own notifications" ON notifications FOR UPDATE USING (user_id = auth.uid());

-- ========== audit_logs ==========
CREATE POLICY "Users view own audit logs" ON audit_logs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Admins view org audit logs" ON audit_logs FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('admin'));

-- ========== import_jobs ==========
CREATE POLICY "Users view own imports" ON import_jobs FOR SELECT USING (organization_id = public.user_organization_id() AND created_by = auth.uid());
CREATE POLICY "Admins view all imports" ON import_jobs FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('admin'));
CREATE POLICY "Users create imports" ON import_jobs FOR INSERT WITH CHECK (organization_id = public.user_organization_id());

-- ========== export_jobs ==========
CREATE POLICY "Users view own exports" ON export_jobs FOR SELECT USING (organization_id = public.user_organization_id() AND created_by = auth.uid());
CREATE POLICY "Admins view all exports" ON export_jobs FOR SELECT USING (organization_id = public.user_organization_id() AND public.has_role('admin'));
CREATE POLICY "Users create exports" ON export_jobs FOR INSERT WITH CHECK (organization_id = public.user_organization_id());

-- ========== ai_conversations ==========
CREATE POLICY "Users view own AI conversations" ON ai_conversations FOR SELECT USING (user_id = auth.uid() AND is_deleted = false);
CREATE POLICY "Users create AI conversations" ON ai_conversations FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own AI conversations" ON ai_conversations FOR UPDATE USING (user_id = auth.uid());

-- ========== ai_messages ==========
CREATE POLICY "Users view own AI messages" ON ai_messages FOR SELECT USING (EXISTS (SELECT 1 FROM ai_conversations WHERE id = conversation_id AND user_id = auth.uid()));
CREATE POLICY "Users create AI messages" ON ai_messages FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM ai_conversations WHERE id = conversation_id AND user_id = auth.uid()));

-- ========== ai_tool_logs ==========
CREATE POLICY "Users view own AI tool logs" ON ai_tool_logs FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "System creates AI tool logs" ON ai_tool_logs FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM ai_conversations WHERE id = conversation_id AND user_id = auth.uid()));

-- ========== knowledge_documents ==========
CREATE POLICY "Users view knowledge docs" ON knowledge_documents FOR SELECT USING (organization_id = public.user_organization_id() AND is_deleted = false);
CREATE POLICY "HR manage knowledge docs" ON knowledge_documents FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr')));

-- ========== knowledge_chunks ==========
CREATE POLICY "Users view knowledge chunks" ON knowledge_chunks FOR SELECT USING (organization_id = public.user_organization_id());
CREATE POLICY "HR manage knowledge chunks" ON knowledge_chunks FOR ALL USING (organization_id = public.user_organization_id() AND (public.has_role('admin') OR public.has_role('hr')));
