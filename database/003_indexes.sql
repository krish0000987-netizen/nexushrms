-- ====================================================
-- FILE: 003_indexes.sql
-- Performance indexes for all tables
-- Run this AFTER 002_schema.sql
-- ====================================================

-- organizations
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_organizations_active ON organizations(is_active);

-- branches
CREATE INDEX IF NOT EXISTS idx_branches_org ON branches(organization_id);
CREATE INDEX IF NOT EXISTS idx_branches_active ON branches(is_active) WHERE is_deleted = false;

-- departments
CREATE INDEX IF NOT EXISTS idx_departments_org ON departments(organization_id);
CREATE INDEX IF NOT EXISTS idx_departments_branch ON departments(branch_id);
CREATE INDEX IF NOT EXISTS idx_departments_active ON departments(is_active) WHERE is_deleted = false;

-- designations
CREATE INDEX IF NOT EXISTS idx_designations_org ON designations(organization_id);
CREATE INDEX IF NOT EXISTS idx_designations_dept ON designations(department_id);
CREATE INDEX IF NOT EXISTS idx_designations_active ON designations(is_active);

-- roles
CREATE INDEX IF NOT EXISTS idx_roles_org ON roles(organization_id);
CREATE INDEX IF NOT EXISTS idx_roles_slug ON roles(organization_id, slug) WHERE is_deleted = false;

-- role_permissions
CREATE INDEX IF NOT EXISTS idx_role_permissions_role ON role_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_perm ON role_permissions(permission_id);

-- user_roles
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_org ON user_roles(organization_id);

-- profiles
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_org ON profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_profiles_active ON profiles(is_active) WHERE is_deleted = false;

-- employees
CREATE INDEX IF NOT EXISTS idx_employees_org ON employees(organization_id);
CREATE INDEX IF NOT EXISTS idx_employees_user ON employees(user_id);
CREATE INDEX IF NOT EXISTS idx_employees_id ON employees(organization_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_branch ON employees(branch_id);
CREATE INDEX IF NOT EXISTS idx_employees_manager ON employees(manager_id);
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(employment_status);
CREATE INDEX IF NOT EXISTS idx_employees_active ON employees(is_active) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_employees_search ON employees USING GIN(to_tsvector('english', first_name || ' ' || COALESCE(last_name, '') || ' ' || COALESCE(email, '')));

-- employee_documents
CREATE INDEX IF NOT EXISTS idx_emp_docs_employee ON employee_documents(employee_id) WHERE is_deleted = false;

-- employee_bank_details
CREATE INDEX IF NOT EXISTS idx_emp_bank_employee ON employee_bank_details(employee_id) WHERE is_deleted = false;

-- attendance
CREATE INDEX IF NOT EXISTS idx_attendance_org_emp ON attendance(organization_id, employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_org_date ON attendance(organization_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_status ON attendance(status) WHERE is_deleted = false;

-- leave_types
CREATE INDEX IF NOT EXISTS idx_leave_types_org ON leave_types(organization_id) WHERE is_active = true;

-- leave_policies
CREATE INDEX IF NOT EXISTS idx_leave_policies_org ON leave_policies(organization_id);

-- leave_allocations
CREATE INDEX IF NOT EXISTS idx_leave_alloc_emp ON leave_allocations(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_alloc_org_emp_type ON leave_allocations(organization_id, employee_id, leave_type_id);

-- leave_applications
CREATE INDEX IF NOT EXISTS idx_leave_apps_emp ON leave_applications(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_apps_org_status ON leave_applications(organization_id, status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_leave_apps_dates ON leave_applications(from_date, to_date) WHERE is_deleted = false;

-- holidays
CREATE INDEX IF NOT EXISTS idx_holidays_org_date ON holidays(organization_id, date) WHERE is_active = true;

-- salary_components
CREATE INDEX IF NOT EXISTS idx_salary_components_org ON salary_components(organization_id) WHERE is_active = true;

-- salary_structures
CREATE INDEX IF NOT EXISTS idx_salary_structures_org ON salary_structures(organization_id) WHERE is_active = true;

-- salary_structure_components
CREATE INDEX IF NOT EXISTS idx_ssc_structure ON salary_structure_components(salary_structure_id);

-- employee_salary_assignments
CREATE INDEX IF NOT EXISTS idx_esa_employee ON employee_salary_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_esa_emp_active ON employee_salary_assignments(employee_id) WHERE is_active = true;

-- payroll_periods
CREATE INDEX IF NOT EXISTS idx_payroll_periods_org ON payroll_periods(organization_id);
CREATE INDEX IF NOT EXISTS idx_payroll_periods_status ON payroll_periods(status);

-- payroll_runs
CREATE INDEX IF NOT EXISTS idx_payroll_runs_org_period ON payroll_runs(organization_id, payroll_period_id);
CREATE INDEX IF NOT EXISTS idx_payroll_runs_employee ON payroll_runs(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_runs_status ON payroll_runs(status);

-- payslips
CREATE INDEX IF NOT EXISTS idx_payslips_emp ON payslips(employee_id);
CREATE INDEX IF NOT EXISTS idx_payslips_period ON payslips(payroll_period_id);

-- tax_rules
CREATE INDEX IF NOT EXISTS idx_tax_rules_org_active ON tax_rules(organization_id) WHERE is_active = true;

-- pf_rules
CREATE INDEX IF NOT EXISTS idx_pf_rules_org_active ON pf_rules(organization_id) WHERE is_active = true;

-- esi_rules
CREATE INDEX IF NOT EXISTS idx_esi_rules_org_active ON esi_rules(organization_id) WHERE is_active = true;

-- professional_tax_rules
CREATE INDEX IF NOT EXISTS idx_pt_rules_org_active ON professional_tax_rules(organization_id, state_code) WHERE is_active = true;

-- candidates
CREATE INDEX IF NOT EXISTS idx_candidates_org ON candidates(organization_id);
CREATE INDEX IF NOT EXISTS idx_candidates_status ON candidates(status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_candidates_recruiter ON candidates(recruiter_id);
CREATE INDEX IF NOT EXISTS idx_candidates_search ON candidates USING GIN(to_tsvector('english', COALESCE(first_name, '') || ' ' || COALESCE(last_name, '') || ' ' || COALESCE(profile_summary, '')));
CREATE INDEX IF NOT EXISTS idx_candidates_skills ON candidates USING GIN(skills);

-- candidate_education
CREATE INDEX IF NOT EXISTS idx_cand_edu_candidate ON candidate_education(candidate_id);

-- candidate_experience
CREATE INDEX IF NOT EXISTS idx_cand_exp_candidate ON candidate_experience(candidate_id);

-- job_requisitions
CREATE INDEX IF NOT EXISTS idx_job_req_org ON job_requisitions(organization_id);
CREATE INDEX IF NOT EXISTS idx_job_req_status ON job_requisitions(status) WHERE is_deleted = false;

-- job_openings
CREATE INDEX IF NOT EXISTS idx_job_open_org ON job_openings(organization_id);
CREATE INDEX IF NOT EXISTS idx_job_open_status ON job_openings(status) WHERE is_deleted = false;

-- applications
CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_opening_id);
CREATE INDEX IF NOT EXISTS idx_applications_candidate ON applications(candidate_id);
CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications(organization_id, stage) WHERE is_deleted = false;

-- interviews
CREATE INDEX IF NOT EXISTS idx_interviews_application ON interviews(application_id);
CREATE INDEX IF NOT EXISTS idx_interviews_candidate ON interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_interviews_scheduled ON interviews(scheduled_at) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_interviews_status ON interviews(status);

-- interview_feedback
CREATE INDEX IF NOT EXISTS idx_int_feedback_interview ON interview_feedback(interview_id);

-- offers
CREATE INDEX IF NOT EXISTS idx_offers_candidate ON offers(candidate_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON offers(status);

-- goals
CREATE INDEX IF NOT EXISTS idx_goals_employee ON goals(employee_id);
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_goals_dates ON goals(start_date, end_date);

-- performance_cycles
CREATE INDEX IF NOT EXISTS idx_perf_cycles_org ON performance_cycles(organization_id) WHERE is_active = true;

-- appraisals
CREATE INDEX IF NOT EXISTS idx_appraisals_cycle ON appraisals(performance_cycle_id);
CREATE INDEX IF NOT EXISTS idx_appraisals_employee ON appraisals(employee_id);
CREATE INDEX IF NOT EXISTS idx_appraisals_status ON appraisals(status);

-- leads
CREATE INDEX IF NOT EXISTS idx_leads_org ON leads(organization_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_leads_assigned ON leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_source ON leads(lead_source);

-- customers
CREATE INDEX IF NOT EXISTS idx_customers_org ON customers(organization_id);
CREATE INDEX IF NOT EXISTS idx_customers_active ON customers(status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_customers_lead ON customers(lead_id) WHERE lead_id IS NOT NULL;

-- contacts
CREATE INDEX IF NOT EXISTS idx_contacts_customer ON contacts(customer_id);

-- deals
CREATE INDEX IF NOT EXISTS idx_deals_org ON deals(organization_id);
CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_deals_assigned ON deals(assigned_to);

-- crm_activities
CREATE INDEX IF NOT EXISTS idx_crm_activity_entity ON crm_activities(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_crm_activity_due ON crm_activities(due_at) WHERE completed = false AND is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_crm_activity_assigned ON crm_activities(assigned_to);

-- cold_calls
CREATE INDEX IF NOT EXISTS idx_cold_calls_emp ON cold_calls(employee_id);
CREATE INDEX IF NOT EXISTS idx_cold_calls_date ON cold_calls(created_at);
CREATE INDEX IF NOT EXISTS idx_cold_calls_outcome ON cold_calls(outcome);

-- tasks
CREATE INDEX IF NOT EXISTS idx_tasks_assigned ON tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date) WHERE status NOT IN ('completed', 'cancelled');
CREATE INDEX IF NOT EXISTS idx_tasks_dept ON tasks(department_id);

-- expenses
CREATE INDEX IF NOT EXISTS idx_expenses_employee ON expenses(employee_id);
CREATE INDEX IF NOT EXISTS idx_expenses_org_date ON expenses(organization_id, expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_status ON expenses(approval_status);

-- employee_advances
CREATE INDEX IF NOT EXISTS idx_advances_employee ON employee_advances(employee_id);
CREATE INDEX IF NOT EXISTS idx_advances_status ON employee_advances(approval_status);

-- announcements
CREATE INDEX IF NOT EXISTS idx_announcements_org_active ON announcements(organization_id, is_active) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_announcements_published ON announcements(published_at);

-- products
CREATE INDEX IF NOT EXISTS idx_products_org ON products(organization_id) WHERE is_deleted = false;

-- product_categories
CREATE INDEX IF NOT EXISTS idx_product_cats_org ON product_categories(organization_id);

-- vendors
CREATE INDEX IF NOT EXISTS idx_vendors_org ON vendors(organization_id) WHERE is_deleted = false;

-- inventory
CREATE INDEX IF NOT EXISTS idx_inventory_org_product ON inventory(organization_id, product_id);

-- stock_movements
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_date ON stock_movements(created_at);

-- purchase_orders
CREATE INDEX IF NOT EXISTS idx_purchase_orders_org ON purchase_orders(organization_id) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_purchase_orders_vendor ON purchase_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_status ON purchase_orders(status);

-- sales_orders
CREATE INDEX IF NOT EXISTS idx_sales_orders_org ON sales_orders(organization_id) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_sales_orders_customer ON sales_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_orders_status ON sales_orders(status);

-- invoices
CREATE INDEX IF NOT EXISTS idx_invoices_org ON invoices(organization_id) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_due ON invoices(due_date) WHERE status IN ('sent', 'overdue');

-- payments
CREATE INDEX IF NOT EXISTS idx_payments_org ON payments(organization_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);

-- field_employees
CREATE INDEX IF NOT EXISTS idx_field_employees_emp ON field_employees(employee_id);
CREATE INDEX IF NOT EXISTS idx_field_employees_org ON field_employees(organization_id);

-- field_locations
CREATE INDEX IF NOT EXISTS idx_field_locations_employee ON field_locations(field_employee_id);
CREATE INDEX IF NOT EXISTS idx_field_locations_created ON field_locations(created_at);

-- field_visits
CREATE INDEX IF NOT EXISTS idx_field_visits_emp ON field_visits(field_employee_id);
CREATE INDEX IF NOT EXISTS idx_field_visits_status ON field_visits(status);
CREATE INDEX IF NOT EXISTS idx_field_visits_date ON field_visits(check_in_at);

-- sales_activities
CREATE INDEX IF NOT EXISTS idx_sales_activities_emp ON sales_activities(employee_id);
CREATE INDEX IF NOT EXISTS idx_sales_activities_due ON sales_activities(due_at) WHERE completed = false AND is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_sales_activities_type ON sales_activities(activity_type);

-- notifications
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(user_id, is_read) WHERE is_deleted = false;
CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);

-- audit_logs
CREATE INDEX IF NOT EXISTS idx_audit_logs_org ON audit_logs(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

-- import_jobs
CREATE INDEX IF NOT EXISTS idx_import_jobs_org ON import_jobs(organization_id);
CREATE INDEX IF NOT EXISTS idx_import_jobs_status ON import_jobs(status);

-- export_jobs
CREATE INDEX IF NOT EXISTS idx_export_jobs_org ON export_jobs(organization_id);
CREATE INDEX IF NOT EXISTS idx_export_jobs_status ON export_jobs(status);

-- ai_conversations
CREATE INDEX IF NOT EXISTS idx_ai_conv_user ON ai_conversations(user_id) WHERE is_deleted = false;

-- ai_messages
CREATE INDEX IF NOT EXISTS idx_ai_messages_conversation ON ai_messages(conversation_id, created_at);

-- ai_tool_logs
CREATE INDEX IF NOT EXISTS idx_ai_tool_logs_user ON ai_tool_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_tool_logs_conversation ON ai_tool_logs(conversation_id);

-- knowledge_documents
CREATE INDEX IF NOT EXISTS idx_knowledge_docs_org ON knowledge_documents(organization_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_docs_status ON knowledge_documents(status);

-- knowledge_chunks
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc ON knowledge_chunks(knowledge_document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_org ON knowledge_chunks(organization_id);
-- Vector similarity index for pgvector (IVFFlat)
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
