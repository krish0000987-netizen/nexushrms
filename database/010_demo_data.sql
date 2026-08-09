-- ====================================================
-- FILE: 010_demo_data.sql
-- Demo/seed data for testing — runnable as-is in the
-- Supabase SQL editor (no manual ID substitution needed).
--
-- Creates: Demo Corp organization, branches, departments,
-- designations, roles + permissions, leave types +
-- allocations, salary components + structures, Indian
-- payroll compliance defaults (tax regimes, PF, ESI,
-- professional tax), employees, attendance, payroll
-- periods, leads/customers/deals/cold calls, ATS records,
-- tasks, field sales, PMS, and basic ERP records.
--
-- Idempotent: safe to run more than once.
--
-- NOTE on login: Supabase Auth users cannot be created from
-- SQL. To sign in as a demo user:
--   1. Create the user in Authentication → Users (e.g.
--      owner@demo.com / Admin@12345).
--   2. Run the "Link demo users" block at the end, or set
--      the profile.organization_id via the app onboarding.
-- ====================================================

DO $$
DECLARE
  v_org_id UUID := '00000000-0000-0000-0000-000000000001';
  v_branch_hq UUID;
  v_branch_mum UUID;
  v_dept_eng UUID;
  v_dept_sales UUID;
  v_dept_hr UUID;
  v_dept_finance UUID;
  v_dept_ops UUID;
  v_desig_sw UUID;
  v_desig_sr_sw UUID;
  v_desig_lead UUID;
  v_desig_sales_exe UUID;
  v_desig_sales_mgr UUID;
  v_desig_hr_exe UUID;
  v_desig_accnt UUID;
  v_desig_field UUID;

  -- Employees (fixed UUIDs so cross-module rows can reference them)
  v_emp_owner UUID := '11111111-1111-1111-1111-111111111101';
  v_emp_hr    UUID := '11111111-1111-1111-1111-111111111102';
  v_emp_mgr   UUID := '11111111-1111-1111-1111-111111111103';
  v_emp_dev   UUID := '11111111-1111-1111-1111-111111111104';
  v_emp_dev2  UUID := '11111111-1111-1111-1111-111111111105';
  v_emp_sales UUID := '11111111-1111-1111-1111-111111111106';
  v_emp_sales2 UUID := '11111111-1111-1111-1111-111111111107';
  v_emp_field UUID := '11111111-1111-1111-1111-111111111108';
  v_emp_field2 UUID := '11111111-1111-1111-1111-111111111109';
  v_emp_acct  UUID := '11111111-1111-1111-1111-111111111110';

  v_role_owner UUID;
  v_role_admin UUID;
  v_role_hr UUID;
  v_role_manager UUID;
  v_role_employee UUID;
  v_role_sales_mgr UUID;
  v_role_field UUID;
  v_role_recruiter UUID;
  v_role_payroll UUID;

  v_lt_cl UUID; v_lt_el UUID; v_lt_sl UUID;
  v_comp_basic UUID; v_comp_hra UUID; v_comp_spl UUID; v_comp_conv UUID;
  v_comp_pf UUID; v_comp_esi UUID; v_comp_pt UUID; v_comp_tds UUID;
  v_struct_std UUID;
  v_period_aug UUID;
  v_job_eng UUID;
  v_cust1 UUID; v_cust2 UUID; v_cust3 UUID;
  v_cand1 UUID; v_cand2 UUID; v_cand3 UUID;
  v_app1 UUID; v_app2 UUID; v_app3 UUID;
  v_prod1 UUID; v_prod2 UUID;
  v_field_emp1 UUID; v_field_emp2 UUID;
  v_cycle_q3 UUID;
  v_lead1 UUID; v_lead2 UUID; v_lead3 UUID;
  v_goal1 UUID;
  v_pm UUID;
  v_perm RECORD;
BEGIN

-- ============================================
-- 1. ORGANIZATION + STRUCTURE
-- ============================================
INSERT INTO organizations (id, name, slug, domain, timezone, currency, country, city, state, financial_year_start, is_active)
VALUES (v_org_id, 'Demo Corp India', 'demo-corp', 'democorp.in', 'Asia/Kolkata', 'INR', 'India', 'Bengaluru', 'Karnataka', '2026-04-01', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO branches (organization_id, name, code, city, state, is_active) VALUES
  (v_org_id, 'Head Office', 'HQ', 'Bengaluru', 'Karnataka', true),
  (v_org_id, 'Mumbai Office', 'MUM', 'Mumbai', 'Maharashtra', true)
ON CONFLICT (organization_id, name) DO NOTHING;

SELECT id INTO v_branch_hq FROM branches WHERE organization_id = v_org_id AND code = 'HQ';
SELECT id INTO v_branch_mum FROM branches WHERE organization_id = v_org_id AND code = 'MUM';

INSERT INTO departments (organization_id, branch_id, name, code, is_active) VALUES
  (v_org_id, v_branch_hq, 'Engineering', 'ENG', true),
  (v_org_id, v_branch_hq, 'Sales & Marketing', 'SALES', true),
  (v_org_id, v_branch_hq, 'Human Resources', 'HR', true),
  (v_org_id, v_branch_mum, 'Finance & Accounts', 'FIN', true),
  (v_org_id, v_branch_mum, 'Operations', 'OPS', true)
ON CONFLICT (organization_id, name, branch_id) DO NOTHING;

SELECT id INTO v_dept_eng FROM departments WHERE organization_id = v_org_id AND name = 'Engineering';
SELECT id INTO v_dept_sales FROM departments WHERE organization_id = v_org_id AND name = 'Sales & Marketing';
SELECT id INTO v_dept_hr FROM departments WHERE organization_id = v_org_id AND name = 'Human Resources';
SELECT id INTO v_dept_finance FROM departments WHERE organization_id = v_org_id AND name = 'Finance & Accounts';
SELECT id INTO v_dept_ops FROM departments WHERE organization_id = v_org_id AND name = 'Operations';

INSERT INTO designations (organization_id, department_id, title, level, is_active) VALUES
  (v_org_id, v_dept_eng, 'Software Engineer', 2, true),
  (v_org_id, v_dept_eng, 'Senior Software Engineer', 3, true),
  (v_org_id, v_dept_eng, 'Engineering Lead', 4, true),
  (v_org_id, v_dept_sales, 'Sales Executive', 2, true),
  (v_org_id, v_dept_sales, 'Sales Manager', 4, true),
  (v_org_id, v_dept_hr, 'HR Executive', 2, true),
  (v_org_id, v_dept_finance, 'Accountant', 2, true),
  (v_org_id, v_dept_ops, 'Field Executive', 2, true)
ON CONFLICT (organization_id, title, department_id) DO NOTHING;

SELECT id INTO v_desig_sw FROM designations WHERE organization_id = v_org_id AND title = 'Software Engineer';
SELECT id INTO v_desig_sr_sw FROM designations WHERE organization_id = v_org_id AND title = 'Senior Software Engineer';
SELECT id INTO v_desig_lead FROM designations WHERE organization_id = v_org_id AND title = 'Engineering Lead';
SELECT id INTO v_desig_sales_exe FROM designations WHERE organization_id = v_org_id AND title = 'Sales Executive';
SELECT id INTO v_desig_sales_mgr FROM designations WHERE organization_id = v_org_id AND title = 'Sales Manager';
SELECT id INTO v_desig_hr_exe FROM designations WHERE organization_id = v_org_id AND title = 'HR Executive';
SELECT id INTO v_desig_accnt FROM designations WHERE organization_id = v_org_id AND title = 'Accountant';
SELECT id INTO v_desig_field FROM designations WHERE organization_id = v_org_id AND title = 'Field Executive';

-- ============================================
-- 2. ROLES
-- ============================================
INSERT INTO roles (organization_id, name, slug, description, is_system_role, is_active) VALUES
  (v_org_id, 'Owner', 'owner', 'Organization owner — full access', true, true),
  (v_org_id, 'Admin', 'admin', 'Administrator — operational control', true, true),
  (v_org_id, 'HR Manager', 'hr', 'Human resources management', true, true),
  (v_org_id, 'Manager', 'manager', 'Department / team manager', true, true),
  (v_org_id, 'Employee', 'employee', 'Regular employee', true, true),
  (v_org_id, 'Sales Manager', 'sales_manager', 'Sales team lead', true, true),
  (v_org_id, 'Field Employee', 'field_employee', 'Field sales / service executive', true, true),
  (v_org_id, 'Recruiter', 'recruiter', 'Recruitment specialist', true, true),
  (v_org_id, 'Payroll Manager', 'payroll_manager', 'Payroll operations', true, true)
ON CONFLICT (organization_id, slug) DO NOTHING;

SELECT id INTO v_role_owner FROM roles WHERE organization_id = v_org_id AND slug = 'owner';
SELECT id INTO v_role_admin FROM roles WHERE organization_id = v_org_id AND slug = 'admin';
SELECT id INTO v_role_hr FROM roles WHERE organization_id = v_org_id AND slug = 'hr';
SELECT id INTO v_role_manager FROM roles WHERE organization_id = v_org_id AND slug = 'manager';
SELECT id INTO v_role_employee FROM roles WHERE organization_id = v_org_id AND slug = 'employee';
SELECT id INTO v_role_sales_mgr FROM roles WHERE organization_id = v_org_id AND slug = 'sales_manager';
SELECT id INTO v_role_field FROM roles WHERE organization_id = v_org_id AND slug = 'field_employee';
SELECT id INTO v_role_recruiter FROM roles WHERE organization_id = v_org_id AND slug = 'recruiter';
SELECT id INTO v_role_payroll FROM roles WHERE organization_id = v_org_id AND slug = 'payroll_manager';

-- Permission grants: 'module:action' pairs per role
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (SELECT v_role_owner AS role_id, ARRAY[
        'hrms:read','hrms:create','hrms:update','hrms:export',
        'attendance:read','attendance:manage','attendance:export',
        'leave:read','leave:approve','leave:manage','leave:export',
        'payroll:read','payroll:approve','payroll:manage','payroll:export',
        'ats:read','ats:create','ats:update','ats:manage','ats:export',
        'pms:read','pms:create','pms:update','pms:manage',
        'crm:read','crm:create','crm:update','crm:manage','crm:export',
        'sales:read','sales:create','sales:update','sales:manage',
        'field_sales:read','field_sales:create','field_sales:update','field_sales:manage',
        'erp:read','erp:create','erp:update','erp:manage','erp:export',
        'cms:read','cms:create','cms:update','cms:manage',
        'reports:read','reports:create','reports:export',
        'settings:read','settings:update','settings:manage',
        'users:read','users:create','users:update','users:delete','users:manage_roles',
        'admin:full_access'
      ] AS perms
      UNION ALL SELECT v_role_admin, ARRAY[
        'hrms:read','hrms:create','hrms:update','hrms:export',
        'attendance:read','attendance:update','attendance:approve','attendance:manage',
        'leave:read','leave:approve','leave:manage','leave:export',
        'payroll:read','payroll:approve','payroll:manage','payroll:export',
        'ats:read','ats:create','ats:update','ats:manage',
        'pms:read','pms:create','pms:update','pms:manage',
        'crm:read','crm:create','crm:update','crm:manage','crm:export',
        'sales:read','sales:create','sales:update','sales:manage',
        'field_sales:read','field_sales:create','field_sales:update','field_sales:manage',
        'erp:read','erp:create','erp:update','erp:manage','erp:export',
        'cms:read','cms:create','cms:update','cms:manage',
        'reports:read','reports:create','reports:export',
        'settings:read','settings:update','settings:manage',
        'users:read','users:create','users:update','users:manage_roles'
      ] AS perms
      UNION ALL SELECT v_role_hr, ARRAY[
        'hrms:read','hrms:create','hrms:update','hrms:export',
        'attendance:read','attendance:update','attendance:approve','attendance:export',
        'leave:read','leave:approve','leave:manage','leave:export',
        'payroll:read','payroll:approve',
        'ats:read','ats:create','ats:update','ats:manage',
        'pms:read','pms:create','pms:update','pms:manage',
        'cms:read','cms:create','cms:update',
        'reports:read','reports:export',
        'users:read','users:manage_roles'
      ] AS perms
      UNION ALL SELECT v_role_manager, ARRAY[
        'hrms:read','attendance:read','attendance:update',
        'leave:read','leave:approve',
        'pms:read','pms:create','pms:update',
        'crm:read','sales:read','sales:update',
        'field_sales:read','reports:read'
      ] AS perms
      UNION ALL SELECT v_role_employee, ARRAY[
        'hrms:read','attendance:read','leave:read','leave:apply',
        'pms:read','crm:read','sales:read','field_sales:read','reports:read'
      ] AS perms
      UNION ALL SELECT v_role_sales_mgr, ARRAY[
        'hrms:read','crm:read','crm:create','crm:update','crm:manage','crm:export',
        'sales:read','sales:create','sales:update','sales:manage','sales:export',
        'field_sales:read','field_sales:manage',
        'reports:read','reports:create','reports:export'
      ] AS perms
      UNION ALL SELECT v_role_field, ARRAY[
        'crm:read','crm:create','sales:read','sales:create',
        'field_sales:read','field_sales:create','field_sales:update'
      ] AS perms
      UNION ALL SELECT v_role_recruiter, ARRAY[
        'ats:read','ats:create','ats:update','ats:export',
        'crm:read','reports:read'
      ] AS perms
      UNION ALL SELECT v_role_payroll, ARRAY[
        'payroll:read','payroll:approve','payroll:manage','payroll:export',
        'hrms:read','reports:read','reports:export'
      ] AS perms
    ) grants(role_id, perms)
CROSS JOIN LATERAL unnest(grants.perms) AS perm(col)
JOIN roles r ON r.id = grants.role_id
JOIN permissions p ON p.module = split_part(perm.col, ':', 1) AND p.action = split_part(perm.col, ':', 2)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ============================================
-- 3. LEAVE TYPES
-- ============================================
INSERT INTO leave_types (organization_id, name, code, description, color, is_paid, max_days_per_year, can_carry_forward, max_carry_forward_days) VALUES
  (v_org_id, 'Casual Leave', 'CL', 'Casual leave for personal needs', '#3b82f6', true, 12, true, 5),
  (v_org_id, 'Earned Leave', 'EL', 'Earned / privilege leave', '#10b981', true, 24, true, 10),
  (v_org_id, 'Sick Leave', 'SL', 'Medical leave', '#ef4444', true, 10, false, 0),
  (v_org_id, 'Maternity Leave', 'ML', 'Maternity leave', '#ec4899', true, 180, false, 0),
  (v_org_id, 'Compensatory Off', 'CO', 'Comp off for overtime', '#f59e0b', true, 5, false, 0)
ON CONFLICT (organization_id, code) DO NOTHING;

SELECT id INTO v_lt_cl FROM leave_types WHERE organization_id = v_org_id AND code = 'CL';
SELECT id INTO v_lt_el FROM leave_types WHERE organization_id = v_org_id AND code = 'EL';
SELECT id INTO v_lt_sl FROM leave_types WHERE organization_id = v_org_id AND code = 'SL';

-- ============================================
-- 4. PAYROLL CONFIGURATION (Indian compliance)
-- ============================================
INSERT INTO salary_components (organization_id, name, code, component_type, calculation_type, is_taxable, is_pf_applicable, is_esi_applicable, is_professional_tax_applicable, display_order, is_active) VALUES
  (v_org_id, 'Basic Salary', 'BASIC', 'earning', 'percentage_of_basic', true, true, true, true, 1, true),
  (v_org_id, 'House Rent Allowance', 'HRA', 'earning', 'percentage_of_basic', true, false, true, true, 2, true),
  (v_org_id, 'Special Allowance', 'SPL_ALLOW', 'earning', 'fixed', true, false, true, true, 3, true),
  (v_org_id, 'Conveyance Allowance', 'CONVEY', 'earning', 'fixed', false, false, true, true, 4, true),
  (v_org_id, 'Overtime', 'OT', 'earning', 'fixed', true, false, true, true, 5, true),
  (v_org_id, 'Provident Fund (Employee)', 'PF_EMP', 'deduction', 'fixed', true, false, false, false, 6, true),
  (v_org_id, 'ESI (Employee)', 'ESI_EMP', 'deduction', 'fixed', false, false, false, false, 7, true),
  (v_org_id, 'Professional Tax', 'PT', 'deduction', 'fixed', true, false, false, false, 8, true),
  (v_org_id, 'Tax Deducted at Source', 'TDS', 'deduction', 'fixed', true, false, false, false, 9, true),
  (v_org_id, 'Employer PF Contribution', 'PF_ER', 'employer_contribution', 'fixed', false, false, false, false, 10, true),
  (v_org_id, 'Employer ESI Contribution', 'ESI_ER', 'employer_contribution', 'fixed', false, false, false, false, 11, true)
ON CONFLICT (organization_id, code) DO NOTHING;

SELECT id INTO v_comp_basic FROM salary_components WHERE organization_id = v_org_id AND code = 'BASIC';
SELECT id INTO v_comp_hra FROM salary_components WHERE organization_id = v_org_id AND code = 'HRA';
SELECT id INTO v_comp_spl FROM salary_components WHERE organization_id = v_org_id AND code = 'SPL_ALLOW';
SELECT id INTO v_comp_conv FROM salary_components WHERE organization_id = v_org_id AND code = 'CONVEY';
SELECT id INTO v_comp_pf FROM salary_components WHERE organization_id = v_org_id AND code = 'PF_EMP';
SELECT id INTO v_comp_esi FROM salary_components WHERE organization_id = v_org_id AND code = 'ESI_EMP';
SELECT id INTO v_comp_pt FROM salary_components WHERE organization_id = v_org_id AND code = 'PT';
SELECT id INTO v_comp_tds FROM salary_components WHERE organization_id = v_org_id AND code = 'TDS';

-- Compliance rules — verify against current Indian law before production use
INSERT INTO tax_rules (organization_id, regime_name, effective_from, is_active, slabs) VALUES
  (v_org_id, 'New Regime FY 2026-27', '2026-04-01', true,
    '[{"up_to": 400000, "rate": 0}, {"up_to": 800000, "rate": 5}, {"up_to": 1200000, "rate": 10}, {"up_to": 1600000, "rate": 15}, {"up_to": 2000000, "rate": 20}, {"up_to": 2400000, "rate": 25}, {"rate": 30}]'),
  (v_org_id, 'Old Regime FY 2026-27', '2026-04-01', false,
    '[{"up_to": 250000, "rate": 0}, {"up_to": 500000, "rate": 5}, {"up_to": 1000000, "rate": 20}, {"rate": 30}]')
ON CONFLICT DO NOTHING;

INSERT INTO pf_rules (organization_id, effective_from, is_active, wage_ceiling, employee_rate, employer_rate, employee_epf_rate, employee_eps_rate) VALUES
  (v_org_id, '2026-04-01', true, 15000, 12.00, 12.00, 3.67, 8.33)
ON CONFLICT DO NOTHING;

INSERT INTO esi_rules (organization_id, effective_from, is_active, wage_ceiling, employee_rate, employer_rate, is_applicable) VALUES
  (v_org_id, '2026-04-01', true, 21000, 0.75, 3.25, true)
ON CONFLICT DO NOTHING;

INSERT INTO professional_tax_rules (organization_id, state_code, effective_from, is_active, slabs) VALUES
  (v_org_id, 'KA', '2026-04-01', true, '[{"up_to": 15000, "amount": 0}, {"up_to": 20000, "amount": 150}, {"amount": 200}]'),
  (v_org_id, 'MH', '2026-04-01', true, '[{"up_to": 7500, "amount": 0}, {"up_to": 10000, "amount": 175}, {"amount": 200}]')
ON CONFLICT DO NOTHING;

-- Salary structure + components
INSERT INTO salary_structures (organization_id, name, description, effective_from, is_active, is_default) VALUES
  (v_org_id, 'Standard Monthly (FY 2026-27)', 'Default monthly structure', '2026-04-01', true, true)
ON CONFLICT DO NOTHING;
SELECT id INTO v_struct_std FROM salary_structures WHERE organization_id = v_org_id AND name = 'Standard Monthly (FY 2026-27)';

INSERT INTO salary_structure_components (salary_structure_id, salary_component_id, amount, percentage, is_active) VALUES
  (v_struct_std, v_comp_basic, 0, 40, true),
  (v_struct_std, v_comp_hra, 0, 20, true),
  (v_struct_std, v_comp_spl, 0, 0, true),
  (v_struct_std, v_comp_conv, 1600, NULL, true),
  (v_struct_std, v_comp_pf, 1800, NULL, true),
  (v_struct_std, v_comp_esi, 0, NULL, true),
  (v_struct_std, v_comp_pt, 200, NULL, true),
  (v_struct_std, v_comp_tds, 0, NULL, true)
ON CONFLICT (salary_structure_id, salary_component_id) DO NOTHING;

-- ============================================
-- 5. EMPLOYEES
-- ============================================
INSERT INTO employees (id, organization_id, employee_id, user_id, first_name, last_name, email, phone, gender, department_id, designation_id, branch_id, manager_id, employment_type, employment_status, joining_date, current_city, current_state, is_active) VALUES
  (v_emp_owner,  v_org_id, 'EMP-0001', NULL, 'Arjun', 'Mehta', 'owner@demo.com', '+91 90000 00001', 'male', v_dept_ops, v_desig_lead, v_branch_hq, NULL, 'full_time', 'active', '2020-01-06', 'Bengaluru', 'Karnataka', true),
  (v_emp_hr,     v_org_id, 'EMP-0002', NULL, 'Priya', 'Sharma', 'hr@demo.com', '+91 90000 00002', 'female', v_dept_hr, v_desig_hr_exe, v_branch_hq, v_emp_owner, 'full_time', 'active', '2021-03-15', 'Bengaluru', 'Karnataka', true),
  (v_emp_mgr,    v_org_id, 'EMP-0003', NULL, 'Rahul', 'Verma', 'manager@demo.com', '+91 90000 00003', 'male', v_dept_eng, v_desig_lead, v_branch_hq, v_emp_owner, 'full_time', 'active', '2020-06-01', 'Bengaluru', 'Karnataka', true),
  (v_emp_dev,    v_org_id, 'EMP-0004', NULL, 'Sneha', 'Iyer', 'sneha@demo.com', '+91 90000 00004', 'female', v_dept_eng, v_desig_sw, v_branch_hq, v_emp_mgr, 'full_time', 'active', '2022-07-11', 'Bengaluru', 'Karnataka', true),
  (v_emp_dev2,   v_org_id, 'EMP-0005', NULL, 'Vikram', 'Nair', 'vikram@demo.com', '+91 90000 00005', 'male', v_dept_eng, v_desig_sr_sw, v_branch_hq, v_emp_mgr, 'full_time', 'active', '2021-09-20', 'Bengaluru', 'Karnataka', true),
  (v_emp_sales,  v_org_id, 'EMP-0006', NULL, 'Kavya', 'Reddy', 'kavya@demo.com', '+91 90000 00006', 'female', v_dept_sales, v_desig_sales_mgr, v_branch_hq, v_emp_owner, 'full_time', 'active', '2021-02-08', 'Hyderabad', 'Telangana', true),
  (v_emp_sales2, v_org_id, 'EMP-0007', NULL, 'Mohit', 'Gupta', 'mohit@demo.com', '+91 90000 00007', 'male', v_dept_sales, v_desig_sales_exe, v_branch_mum, v_emp_sales, 'full_time', 'active', '2022-11-14', 'Mumbai', 'Maharashtra', true),
  (v_emp_field,  v_org_id, 'EMP-0008', NULL, 'Ramesh', 'Patil', 'ramesh@demo.com', '+91 90000 00008', 'male', v_dept_ops, v_desig_field, v_branch_mum, v_emp_sales, 'full_time', 'active', '2023-01-09', 'Pune', 'Maharashtra', true),
  (v_emp_field2, v_org_id, 'EMP-0009', NULL, 'Anita', 'Desai', 'anita@demo.com', '+91 90000 00009', 'female', v_dept_ops, v_desig_field, v_branch_mum, v_emp_sales, 'full_time', 'active', '2023-04-03', 'Mumbai', 'Maharashtra', true),
  (v_emp_acct,   v_org_id, 'EMP-0010', NULL, 'Farhan', 'Khan', 'farhan@demo.com', '+91 90000 00010', 'male', v_dept_finance, v_desig_accnt, v_branch_mum, v_emp_owner, 'full_time', 'active', '2021-05-17', 'Mumbai', 'Maharashtra', true)
ON CONFLICT (id) DO NOTHING;

-- Leave allocations for the demo employees
INSERT INTO leave_allocations (organization_id, employee_id, leave_type_id, fiscal_year, allocated_days, used_days, pending_days, carried_forward_days) VALUES
  (v_org_id, v_emp_dev,   v_lt_cl, '2026-27', 12, 3, 0, 2),
  (v_org_id, v_emp_dev,   v_lt_el, '2026-27', 24, 5, 0, 4),
  (v_org_id, v_emp_dev,   v_lt_sl, '2026-27', 10, 1, 0, 0),
  (v_org_id, v_emp_dev2,  v_lt_cl, '2026-27', 12, 2, 0, 0),
  (v_org_id, v_emp_dev2,  v_lt_el, '2026-27', 24, 4, 0, 2),
  (v_org_id, v_emp_sales, v_lt_cl, '2026-27', 12, 6, 0, 0),
  (v_org_id, v_emp_sales, v_lt_el, '2026-27', 24, 8, 2, 0),
  (v_org_id, v_emp_sales2, v_lt_cl, '2026-27', 12, 4, 1, 0),
  (v_org_id, v_emp_sales2, v_lt_el, '2026-27', 24, 3, 0, 1)
ON CONFLICT (organization_id, employee_id, leave_type_id, fiscal_year) DO NOTHING;

-- Salary assignments
INSERT INTO employee_salary_assignments (organization_id, employee_id, salary_structure_id, ctc, gross_salary, effective_from, is_active) VALUES
  (v_org_id, v_emp_owner,  v_struct_std, 3600000, 240000, '2026-04-01', true),
  (v_org_id, v_emp_hr,     v_struct_std, 900000, 60000, '2026-04-01', true),
  (v_org_id, v_emp_mgr,    v_struct_std, 1800000, 120000, '2026-04-01', true),
  (v_org_id, v_emp_dev,    v_struct_std, 900000, 60000, '2026-04-01', true),
  (v_org_id, v_emp_dev2,   v_struct_std, 1500000, 100000, '2026-04-01', true),
  (v_org_id, v_emp_sales,  v_struct_std, 1500000, 100000, '2026-04-01', true),
  (v_org_id, v_emp_sales2, v_struct_std, 900000, 60000, '2026-04-01', true),
  (v_org_id, v_emp_field,  v_struct_std, 720000, 48000, '2026-04-01', true),
  (v_org_id, v_emp_field2, v_struct_std, 720000, 48000, '2026-04-01', true),
  (v_org_id, v_emp_acct,   v_struct_std, 900000, 60000, '2026-04-01', true)
ON CONFLICT DO NOTHING;

-- ============================================
-- 6. ATTENDANCE (last 20 working days, current month)
-- ============================================
INSERT INTO attendance (organization_id, employee_id, date, check_in_at, check_out_at, total_hours, status)
SELECT v_org_id, e.id, d.day,
  (d.day::timestamp + time '09:15') AT TIME ZONE 'Asia/Kolkata',
  (d.day::timestamp + time '18:20') AT TIME ZONE 'Asia/Kolkata',
  8.5,
  CASE
    WHEN (e.id = v_emp_field AND EXTRACT(DAY FROM d.day)::int % 7 = 3) THEN 'work_from_home'
    WHEN (e.id = v_emp_dev AND EXTRACT(DAY FROM d.day)::int % 11 = 0) THEN 'leave'
    WHEN EXTRACT(DAY FROM d.day)::int % 13 = 0 THEN 'absent'
    ELSE 'present'
  END
FROM employees e
CROSS JOIN generate_series(CURRENT_DATE - 19, CURRENT_DATE, interval '1 day') AS d(day)
WHERE e.organization_id = v_org_id
  AND EXTRACT(DOW FROM d.day) NOT IN (0, 6)
  AND d.day < CURRENT_DATE
  AND e.id IN (v_emp_dev, v_emp_dev2, v_emp_sales, v_emp_sales2, v_emp_field, v_emp_field2, v_emp_hr, v_emp_acct)
ON CONFLICT (organization_id, employee_id, date) DO NOTHING;

-- ============================================
-- 7. PAYROLL PERIOD
-- ============================================
INSERT INTO payroll_periods (organization_id, name, start_date, end_date, payment_date, status, fiscal_year, month)
VALUES (v_org_id, 'August 2026', '2026-08-01', '2026-08-31', '2026-09-01', 'open', '2026-27', 8)
ON CONFLICT (organization_id, start_date, end_date) DO NOTHING;
SELECT id INTO v_period_aug FROM payroll_periods WHERE organization_id = v_org_id AND start_date = '2026-08-01';

-- ============================================
-- 8. ATS — jobs, candidates, applications, interviews
-- ============================================
INSERT INTO job_requisitions (organization_id, department_id, title, number_of_positions, filled_positions, status, required_skills) VALUES
  (v_org_id, v_dept_eng, 'Backend Developer', 2, 0, 'open', ARRAY['Node.js', 'PostgreSQL', 'AWS']),
  (v_org_id, v_dept_sales, 'Sales Executive', 3, 1, 'open', ARRAY['B2B sales', 'CRM'])
ON CONFLICT DO NOTHING;

INSERT INTO job_openings (organization_id, requisition_id, job_code, title, location, employment_type, status, required_skills, min_experience_years, max_experience_years) VALUES
  (v_org_id, (SELECT id FROM job_requisitions WHERE organization_id = v_org_id AND title = 'Backend Developer' LIMIT 1), 'JOB-001', 'Backend Developer', 'Bengaluru', 'full_time', 'open', ARRAY['Node.js', 'PostgreSQL'], 2, 6),
  (v_org_id, (SELECT id FROM job_requisitions WHERE organization_id = v_org_id AND title = 'Sales Executive' LIMIT 1), 'JOB-002', 'Sales Executive', 'Mumbai', 'full_time', 'open', ARRAY['B2B sales'], 1, 4)
ON CONFLICT (organization_id, job_code) DO NOTHING;
SELECT id INTO v_job_eng FROM job_openings WHERE organization_id = v_org_id AND job_code = 'JOB-001';

INSERT INTO candidates (organization_id, first_name, last_name, email, phone, current_location, total_experience_years, skills, status, source) VALUES
  (v_org_id, 'Nikhil', 'Rao', 'nikhil.rao@example.com', '+91 98000 10001', 'Bengaluru', 4, ARRAY['Node.js', 'PostgreSQL', 'React'], 'interview_scheduled', 'referral'),
  (v_org_id, 'Divya', 'Menon', 'divya.m@example.com', '+91 98000 10002', 'Pune', 3, ARRAY['Python', 'Django', 'PostgreSQL'], 'shortlisted', 'website'),
  (v_org_id, 'Akash', 'Singh', 'akash.s@example.com', '+91 98000 10003', 'Mumbai', 2, ARRAY['Sales', 'Negotiation'], 'screening', 'cold_call')
ON CONFLICT DO NOTHING;

SELECT id INTO v_cand1 FROM candidates WHERE organization_id = v_org_id AND email = 'nikhil.rao@example.com';
SELECT id INTO v_cand2 FROM candidates WHERE organization_id = v_org_id AND email = 'divya.m@example.com';
SELECT id INTO v_cand3 FROM candidates WHERE organization_id = v_org_id AND email = 'akash.s@example.com';

INSERT INTO applications (organization_id, job_opening_id, candidate_id, application_number, stage, status, applied_at) VALUES
  (v_org_id, v_job_eng, v_cand1, 'APP-0001', 'interview', 'active', NOW() - interval '5 days'),
  (v_org_id, v_job_eng, v_cand2, 'APP-0002', 'shortlisted', 'active', NOW() - interval '3 days'),
  (v_org_id, (SELECT id FROM job_openings WHERE organization_id = v_org_id AND job_code = 'JOB-002'), v_cand3, 'APP-0003', 'screening', 'active', NOW() - interval '2 days')
ON CONFLICT (organization_id, application_number) DO NOTHING;

SELECT id INTO v_app1 FROM applications WHERE organization_id = v_org_id AND application_number = 'APP-0001';
SELECT id INTO v_app2 FROM applications WHERE organization_id = v_org_id AND application_number = 'APP-0002';

INSERT INTO interviews (organization_id, application_id, candidate_id, job_opening_id, interview_type, round_number, scheduled_at, status) VALUES
  (v_org_id, v_app1, v_cand1, v_job_eng, 'video', 1, NOW() + interval '2 days', 'scheduled'),
  (v_org_id, v_app2, v_cand2, v_job_eng, 'technical', 1, NOW() + interval '4 days', 'scheduled')
ON CONFLICT DO NOTHING;

-- ============================================
-- 9. CRM — leads, customers, deals, cold calls
-- ============================================
INSERT INTO leads (organization_id, first_name, last_name, company_name, email, phone, lead_source, status, estimated_value, probability, assigned_to, city, industry) VALUES
  (v_org_id, 'Suresh', 'Kumar', 'Acme Industries', 'suresh@acme.in', '+91 97000 20001', 'website', 'new', 2500000, 10, NULL, 'Bengaluru', 'Manufacturing'),
  (v_org_id, 'Neha', 'Joshi', 'TechNova Solutions', 'neha@technova.in', '+91 97000 20002', 'referral', 'qualified', 1800000, 40, NULL, 'Pune', 'IT Services'),
  (v_org_id, 'Amit', 'Chawla', 'FreshMart Retail', 'amit@freshmart.in', '+91 97000 20003', 'cold_call', 'meeting_scheduled', 950000, 25, NULL, 'Mumbai', 'Retail')
ON CONFLICT DO NOTHING;
SELECT id INTO v_lead1 FROM leads WHERE organization_id = v_org_id AND email = 'suresh@acme.in';
SELECT id INTO v_lead2 FROM leads WHERE organization_id = v_org_id AND email = 'neha@technova.in';
SELECT id INTO v_lead3 FROM leads WHERE organization_id = v_org_id AND email = 'amit@freshmart.in';

INSERT INTO customers (organization_id, lead_id, company_name, customer_type, industry, city, status) VALUES
  (v_org_id, v_lead2, 'TechNova Solutions', 'business', 'IT Services', 'Pune', 'active'),
  (v_org_id, NULL, 'BlueSky Logistics', 'business', 'Logistics', 'Bengaluru', 'active'),
  (v_org_id, NULL, 'GreenLeaf Organics', 'business', 'FMCG', 'Mumbai', 'active')
ON CONFLICT DO NOTHING;
SELECT id INTO v_cust1 FROM customers WHERE organization_id = v_org_id AND company_name = 'TechNova Solutions';
SELECT id INTO v_cust2 FROM customers WHERE organization_id = v_org_id AND company_name = 'BlueSky Logistics';
SELECT id INTO v_cust3 FROM customers WHERE organization_id = v_org_id AND company_name = 'GreenLeaf Organics';

INSERT INTO deals (organization_id, customer_id, lead_id, title, value, stage, probability, assigned_to) VALUES
  (v_org_id, v_cust1, v_lead2, 'Annual software license', 1800000, 'negotiation', 70, NULL),
  (v_org_id, v_cust2, NULL, 'Fleet tracking rollout', 3200000, 'proposal', 50, NULL),
  (v_org_id, v_cust3, NULL, 'Supply agreement', 950000, 'closed_won', 100, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO cold_calls (organization_id, employee_id, lead_id, contact_name, contact_phone, call_duration_seconds, outcome, call_started_at, notes) VALUES
  (v_org_id, v_emp_sales, v_lead1, 'Suresh Kumar', '+91 97000 20001', 312, 'interested', NOW() - interval '1 day', 'Wants a product demo'),
  (v_org_id, v_emp_sales, v_lead3, 'Amit Chawla', '+91 97000 20003', 205, 'follow_up_required', NOW() - interval '2 days', 'Call back after proposal'),
  (v_org_id, v_emp_sales2, NULL, 'Walk-in prospect', '+91 97000 20004', 95, 'not_connected', NOW() - interval '3 days', NULL)
ON CONFLICT DO NOTHING;

-- ============================================
-- 10. FIELD SALES
-- ============================================
INSERT INTO field_employees (organization_id, employee_id, is_active, is_location_tracking_enabled, last_check_in_at, current_location_name) VALUES
  (v_org_id, v_emp_field, true, true, NOW() - interval '2 hours', 'Andheri West, Mumbai'),
  (v_org_id, v_emp_field2, true, true, NOW() - interval '1 hour', 'Lower Parel, Mumbai')
ON CONFLICT (organization_id, employee_id) DO NOTHING;
SELECT id INTO v_field_emp1 FROM field_employees WHERE organization_id = v_org_id AND employee_id = v_emp_field;
SELECT id INTO v_field_emp2 FROM field_employees WHERE organization_id = v_org_id AND employee_id = v_emp_field2;

INSERT INTO field_visits (organization_id, field_employee_id, customer_id, visit_type, visit_purpose, check_in_at, check_out_at, check_in_location_name, outcome, notes, status) VALUES
  (v_org_id, v_field_emp1, v_cust2, 'sales', 'Fleet tracking demo', NOW() - interval '1 day', NOW() - interval '1 day' + interval '2 hours', 'Whitefield, Bengaluru', 'Positive — pricing review next', 'Client interested in 20 vehicles', 'completed'),
  (v_org_id, v_field_emp2, v_cust3, 'follow_up', 'Sample delivery follow-up', NOW() - interval '2 days', NOW() - interval '2 days' + interval '90 minutes', 'BKC, Mumbai', 'Order confirmed', NULL, 'completed')
ON CONFLICT DO NOTHING;

-- ============================================
-- 11. BASIC ERP
-- ============================================
INSERT INTO products (organization_id, name, sku, cost_price, selling_price, tax_percentage, hsn_code, current_stock, min_stock_level, is_active) VALUES
  (v_org_id, 'Wireless Headset', 'PRD-001', 1200, 1899, 18, '8518', 250, 40, true),
  (v_org_id, 'USB-C Cable Pack', 'PRD-002', 180, 349, 18, '8544', 800, 100, true),
  (v_org_id, 'Laptop Stand', 'PRD-003', 750, 1299, 18, '8302', 15, 30, true)
ON CONFLICT DO NOTHING;
SELECT id INTO v_prod1 FROM products WHERE organization_id = v_org_id AND sku = 'PRD-001';
SELECT id INTO v_prod2 FROM products WHERE organization_id = v_org_id AND sku = 'PRD-002';

INSERT INTO vendors (organization_id, company_name, contact_person, email, phone, city, gstin, is_active) VALUES
  (v_org_id, 'TechSource Imports', 'Rajesh', 'rajesh@techsource.in', '+91 96000 30001', 'Chennai', '33ABCDE1234F1Z5', true),
  (v_org_id, 'OfficeKart Supplies', 'Meena', 'meena@officekart.in', '+91 96000 30002', 'Delhi', '07ABCDE1234F1Z5', true)
ON CONFLICT DO NOTHING;

INSERT INTO purchase_orders (organization_id, vendor_id, po_number, order_date, status, subtotal, tax_amount, total_amount) VALUES
  (v_org_id, (SELECT id FROM vendors WHERE organization_id = v_org_id AND company_name = 'TechSource Imports' LIMIT 1), 'PO-1001', CURRENT_DATE - 10, 'received', 120000, 21600, 141600),
  (v_org_id, (SELECT id FROM vendors WHERE organization_id = v_org_id AND company_name = 'OfficeKart Supplies' LIMIT 1), 'PO-1002', CURRENT_DATE - 3, 'confirmed', 45000, 8100, 53100)
ON CONFLICT (organization_id, po_number) DO NOTHING;

INSERT INTO sales_orders (organization_id, customer_id, so_number, order_date, status, subtotal, tax_amount, total_amount, paid_amount) VALUES
  (v_org_id, v_cust1, 'SO-2001', CURRENT_DATE - 5, 'delivered', 95000, 17100, 112100, 112100),
  (v_org_id, v_cust2, 'SO-2002', CURRENT_DATE - 1, 'processing', 150000, 27000, 177000, 0)
ON CONFLICT (organization_id, so_number) DO NOTHING;

INSERT INTO invoices (organization_id, customer_id, invoice_number, invoice_date, due_date, status, subtotal, tax_amount, total_amount, paid_amount, balance_amount) VALUES
  (v_org_id, v_cust1, 'INV-3001', CURRENT_DATE - 5, CURRENT_DATE + 25, 'paid', 95000, 17100, 112100, 112100, 0),
  (v_org_id, v_cust2, 'INV-3002', CURRENT_DATE - 1, CURRENT_DATE + 29, 'sent', 150000, 27000, 177000, 0, 177000)
ON CONFLICT (organization_id, invoice_number) DO NOTHING;

INSERT INTO payments (organization_id, invoice_id, customer_id, payment_number, payment_method, amount, payment_date, reference_number) VALUES
  (v_org_id, (SELECT id FROM invoices WHERE organization_id = v_org_id AND invoice_number = 'INV-3001'), v_cust1, 'PAY-4001', 'bank_transfer', 112100, CURRENT_DATE - 4, 'NEFT-88231')
ON CONFLICT (organization_id, payment_number) DO NOTHING;

INSERT INTO expenses (organization_id, employee_id, expense_type, amount, expense_date, description, approval_status) VALUES
  (v_org_id, v_emp_field, 'fuel', 1850, CURRENT_DATE - 1, 'Field visit fuel — Andheri route', 'approved'),
  (v_org_id, v_emp_field, 'food', 640, CURRENT_DATE - 2, 'Client lunch', 'pending'),
  (v_org_id, v_emp_sales2, 'travel', 4200, CURRENT_DATE - 3, 'Mumbai–Pune sales trip', 'approved')
ON CONFLICT DO NOTHING;

-- ============================================
-- 12. PMS — goals, cycle, appraisals
-- ============================================
INSERT INTO performance_cycles (organization_id, name, start_date, end_date, appraisal_due_date, status, cycle_type) VALUES
  (v_org_id, 'Q3 2026 Performance Review', '2026-07-01', '2026-09-30', '2026-10-15', 'active', 'quarterly')
ON CONFLICT DO NOTHING;
SELECT id INTO v_cycle_q3 FROM performance_cycles WHERE organization_id = v_org_id AND name = 'Q3 2026 Performance Review';

INSERT INTO goals (organization_id, employee_id, assigned_by, title, goal_type, category, priority, status, start_date, end_date, weight, target_value, current_value, progress_percentage) VALUES
  (v_org_id, v_emp_dev, NULL, 'Ship payments module by Q3', 'individual', 'project', 'high', 'in_progress', '2026-07-01', '2026-09-30', 40, 100, 60, 60),
  (v_org_id, v_emp_sales, NULL, 'Close 3 enterprise deals', 'individual', 'sales', 'high', 'in_progress', '2026-07-01', '2026-09-30', 50, 3, 1, 33),
  (v_org_id, v_emp_field, NULL, 'Complete 40 field visits', 'individual', 'sales', 'medium', 'not_started', '2026-07-01', '2026-09-30', 30, 40, 18, 45)
ON CONFLICT DO NOTHING;

INSERT INTO appraisals (organization_id, performance_cycle_id, employee_id, appraisal_type, overall_rating, goals_rating, competencies_rating, reviewer_comments, status) VALUES
  (v_org_id, v_cycle_q3, v_emp_dev, 'self', 4.0, 4.0, 4.0, 'On track, strong delivery so far.', 'draft'),
  (v_org_id, v_cycle_q3, v_emp_sales, 'manager', 4.5, 4.0, 4.5, 'Exceeding sales targets, great pipeline management.', 'reviewed')
ON CONFLICT (organization_id, performance_cycle_id, employee_id, appraisal_type) DO NOTHING;

-- ============================================
-- 13. TASKS + ANNOUNCEMENTS
-- ============================================
INSERT INTO tasks (organization_id, title, description, status, priority, category, assigned_to, assigned_by, due_date) VALUES
  (v_org_id, 'Prepare Q2 expense report', 'Compile and submit June expense claims', 'in_progress', 'high', 'erp', v_emp_acct, NULL, CURRENT_DATE + 3),
  (v_org_id, 'Schedule interviews for Backend Developer', 'Coordinate 4 candidate interviews', 'pending', 'high', 'recruitment', v_emp_hr, NULL, CURRENT_DATE + 2),
  (v_org_id, 'Follow up with TechNova on proposal', 'Send revised pricing by Friday', 'pending', 'medium', 'crm', v_emp_sales, NULL, CURRENT_DATE + 1)
ON CONFLICT DO NOTHING;

INSERT INTO announcements (organization_id, title, content, announcement_type, priority, published_at, is_active) VALUES
  (v_org_id, 'Diwali Holiday Schedule', 'Office will remain closed from Nov 7–11 for Diwali. Plan leaves accordingly.', 'holiday', 'high', NOW() - interval '3 days', true),
  (v_org_id, 'New Health Insurance Policy', 'Updated health insurance benefits effective next month. Details in HR.', 'policy', 'normal', NOW() - interval '7 days', true)
ON CONFLICT DO NOTHING;

-- ============================================
-- 14. LINK DEMO USERS (optional — run after creating
-- auth users with the same emails, e.g. owner@demo.com)
-- ============================================
-- Uncomment after creating Auth users, replacing <USER_ID> values:
--
-- UPDATE employees SET user_id = '<USER_ID>' WHERE email = 'owner@demo.com';
-- UPDATE employees SET user_id = '<USER_ID>' WHERE email = 'hr@demo.com';
-- UPDATE employees SET user_id = '<USER_ID>' WHERE email = 'manager@demo.com';
-- UPDATE employees SET user_id = '<USER_ID>' WHERE email = 'sneha@demo.com';
--
-- INSERT INTO profiles (id, organization_id, first_name, last_name, email)
-- SELECT id, v_org_id, raw_user_meta_data->>'first_name', raw_user_meta_data->>'last_name', email
-- FROM auth.users WHERE email IN ('owner@demo.com','hr@demo.com','manager@demo.com','sneha@demo.com')
-- ON CONFLICT (id) DO NOTHING;
--
-- INSERT INTO user_roles (user_id, role_id, organization_id, is_active)
-- SELECT u.id, v_role_owner, v_org_id, true FROM auth.users u WHERE u.email = 'owner@demo.com'
-- ON CONFLICT (user_id, role_id, organization_id) DO NOTHING;
-- -- (repeat for hr@demo.com → v_role_hr, manager@demo.com → v_role_manager,
-- --  sneha@demo.com → v_role_employee, kavya@demo.com → v_role_sales_mgr,
-- --  ramesh@demo.com → v_role_field)

RAISE NOTICE 'Demo data seeded for organization Demo Corp India (%)', v_org_id;
END $$;
