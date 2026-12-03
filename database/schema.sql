-- College Management System (CMS V1) — MySQL 8.0 Reference Schema
-- Designed for multi-college and multi-department expansion while initially
-- operating with one department (Computer Science & Engineering) and
-- preserving historical academic records across academic years & semesters.

CREATE TABLE colleges (
  id VARCHAR(36) PRIMARY KEY,
  code VARCHAR(24) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE departments (
  id VARCHAR(36) PRIMARY KEY,
  college_id VARCHAR(36) NOT NULL,
  code VARCHAR(24) NOT NULL,
  name VARCHAR(160) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_dept_college FOREIGN KEY (college_id) REFERENCES colleges(id),
  CONSTRAINT uq_college_dept_code UNIQUE (college_id, code)
);

CREATE TABLE academic_years (
  id VARCHAR(36) PRIMARY KEY,
  college_id VARCHAR(36) NOT NULL,
  label VARCHAR(32) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT fk_ay_college FOREIGN KEY (college_id) REFERENCES colleges(id)
);

CREATE TABLE semesters (
  id VARCHAR(36) PRIMARY KEY,
  academic_year_id VARCHAR(36) NOT NULL,
  department_id VARCHAR(36) NOT NULL,
  semester_number INT NOT NULL,
  name VARCHAR(64) NOT NULL,
  status ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT fk_sem_ay FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
  CONSTRAINT fk_sem_dept FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY,
  college_id VARCHAR(36) NOT NULL,
  department_id VARCHAR(36) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('HOD', 'FACULTY', 'STUDENT') NOT NULL,
  employee_or_roll_code VARCHAR(48) NOT NULL,
  designation VARCHAR(120) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_college FOREIGN KEY (college_id) REFERENCES colleges(id),
  CONSTRAINT fk_user_dept FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE subjects (
  id VARCHAR(36) PRIMARY KEY,
  department_id VARCHAR(36) NOT NULL,
  semester_id VARCHAR(36) NOT NULL,
  code VARCHAR(24) NOT NULL,
  title VARCHAR(160) NOT NULL,
  credits DECIMAL(3,1) NOT NULL,
  CONSTRAINT fk_subj_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_subj_sem FOREIGN KEY (semester_id) REFERENCES semesters(id),
  CONSTRAINT uq_subj_sem_code UNIQUE (semester_id, code)
);

CREATE TABLE notifications (
  id VARCHAR(36) PRIMARY KEY,
  college_id VARCHAR(36) NOT NULL,
  department_id VARCHAR(36) NOT NULL,
  recipient_user_id VARCHAR(36) NULL,
  recipient_role ENUM('HOD', 'FACULTY', 'STUDENT') NULL,
  title VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  category VARCHAR(48) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notif_college FOREIGN KEY (college_id) REFERENCES colleges(id),
  CONSTRAINT fk_notif_dept FOREIGN KEY (department_id) REFERENCES departments(id)
);
