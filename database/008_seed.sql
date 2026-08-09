-- ====================================================
-- FILE: 008_seed.sql
-- Static seed data (permissions, roles, leave types, etc.)
-- Run this AFTER 007_views.sql
-- ====================================================

-- ============================================
-- Seed Permissions
-- ============================================
INSERT INTO permissions (module, action, description) VALUES
-- HRMS
('hrms', 'read', 'View employee records'),
('hrms', 'create', 'Create employee records'),
('hrms', 'update', 'Update employee records'),
('hrms', 'delete', 'Delete employee records'),
('hrms', 'export', 'Export employee data'),

-- Attendance
('attendance', 'read', 'View attendance records'),
('attendance', 'update', 'Mark/edit attendance'),
('attendance', 'approve', 'Approve attendance regularization'),
('attendance', 'manage', 'Full attendance management'),
('attendance', 'export', 'Export attendance data'),

-- Leave
('leave', 'read', 'View leave records'),
('leave', 'apply', 'Apply for leave'),
('leave', 'approve', 'Approve/reject leave'),
('leave', 'manage', 'Full leave management'),
('leave', 'export', 'Export leave data'),

-- Payroll
('payroll', 'read', 'View payroll records'),
('payroll', 'approve', 'Approve payroll runs'),
('payroll', 'manage', 'Full payroll management'),
('payroll', 'export', 'Export payroll data'),

-- ATS
('ats', 'read', 'View recruitment data'),
('ats', 'create', 'Create job postings/candidates'),
('ats', 'update', 'Update recruitment data'),
('ats', 'manage', 'Full ATS management'),
('ats', 'export', 'Export ATS data'),

-- PMS
('pms', 'read', 'View performance data'),
('pms', 'create', 'Create goals/appraisals'),
('pms', 'update', 'Update performance data'),
('pms', 'manage', 'Full PMS management'),
('pms', 'export', 'Export PMS data'),

-- CRM
('crm', 'read', 'View CRM data'),
('crm', 'create', 'Create leads/customers'),
('crm', 'update', 'Update CRM data'),
('crm', 'manage', 'Full CRM management'),
('crm', 'export', 'Export CRM data'),

-- Sales
('sales', 'read', 'View sales data'),
('sales', 'create', 'Create sales activities'),
('sales', 'update', 'Update sales data'),
('sales', 'manage', 'Full sales management'),
('sales', 'export', 'Export sales data'),

-- Field Sales
('field_sales', 'read', 'View field sales data'),
('field_sales', 'create', 'Create field visits'),
('field_sales', 'update', 'Update field data'),
('field_sales', 'manage', 'Full field sales management'),
('field_sales', 'export', 'Export field data'),

-- ERP
('erp', 'read', 'View ERP data'),
('erp', 'create', 'Create ERP records'),
('erp', 'update', 'Update ERP data'),
('erp', 'manage', 'Full ERP management'),
('erp', 'export', 'Export ERP data'),

-- CMS
('cms', 'read', 'View CMS content'),
('cms', 'create', 'Create CMS content'),
('cms', 'update', 'Update CMS content'),
('cms', 'manage', 'Full CMS management'),
('cms', 'export', 'Export CMS data'),

-- Reports
('reports', 'read', 'View reports'),
('reports', 'create', 'Create custom reports'),
('reports', 'export', 'Export reports'),

-- Settings
('settings', 'read', 'View settings'),
('settings', 'update', 'Update settings'),
('settings', 'manage', 'Full settings management'),

-- Users
('users', 'read', 'View users'),
('users', 'create', 'Create users'),
('users', 'update', 'Update users'),
('users', 'delete', 'Delete/deactivate users'),
('users', 'manage_roles', 'Manage user roles and permissions'),

-- Admin
('admin', 'full_access', 'Full administrative access')
ON CONFLICT (module, action) DO NOTHING;

-- ============================================
-- Note: Organization and roles are inserted via the application
-- after a Supabase Auth organization is created.
-- The following are templates for manual insertion:
--
-- Template for creating an organization (run first):
-- INSERT INTO organizations (name, slug, domain, timezone, currency) VALUES
-- ('Acme Corp', 'acme-corp', 'acme.com', 'Asia/Kolkata', 'INR');
--
-- Template for creating roles (use org_id from above):
-- INSERT INTO roles (organization_id, name, slug, description, is_system_role) VALUES
-- ('<org_id>', 'Owner', 'owner', 'Full system access', true),
-- ('<org_id>', 'Admin', 'admin', 'Administrative access', true),
-- ('<org_id>', 'HR Manager', 'hr_manager', 'Human Resources management', true),
-- ('<org_id>', 'HR', 'hr', 'HR operations', true),
-- ('<org_id>', 'Manager', 'manager', 'Department management', true),
-- ('<org_id>', 'Team Leader', 'team_leader', 'Team leadership', true),
-- ('<org_id>', 'Employee', 'employee', 'Standard employee', true),
-- ('<org_id>', 'Recruiter', 'recruiter', 'Recruitment operations', true),
-- ('<org_id>', 'Payroll Manager', 'payroll_manager', 'Payroll management', true),
-- ('<org_id>', 'Payroll', 'payroll', 'Payroll operations', true),
-- ('<org_id>', 'Accountant', 'accountant', 'Accounting operations', true),
-- ('<org_id>', 'Sales Manager', 'sales_manager', 'Sales management', true),
-- ('<org_id>', 'Field Sales Manager', 'field_sales_manager', 'Field sales management', true),
-- ('<org_id>', 'Field Employee', 'field_employee', 'Field operations', true),
-- ('<org_id>', 'CRM Manager', 'crm_manager', 'CRM management', true),
-- ('<org_id>', 'CRM Executive', 'crm_executive', 'CRM operations', true),
-- ('<org_id>', 'Operations Manager', 'operations_manager', 'Operations management', true),
-- ('<org_id>', 'Auditor', 'auditor', 'Audit access', true),
-- ('<org_id>', 'Custom Role', 'custom', 'Custom permissions', false);
--
-- ============================================
