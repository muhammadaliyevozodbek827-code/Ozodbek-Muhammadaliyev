-- Apex SAT Supabase PostgreSQL Schema
-- Run this in your Supabase SQL Editor when connecting a Supabase project.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email_or_phone text not null unique,
  password_hash text not null,
  role text not null default 'student' check (role in ('super_admin', 'teacher', 'student')),
  is_admin boolean not null default false,
  coins integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  lesson_days text not null,
  lesson_time text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_students (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (group_id, student_id)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  status text not null check (status in ('Keldi', 'Kelmadi', 'Sababli')),
  recorded_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (group_id, student_id, date)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('Classwork', 'Homework')),
  title text not null,
  instructions text not null default '',
  due_date date,
  file_url text,
  file_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  notes text not null default '',
  file_url text,
  file_name text,
  grade text,
  teacher_feedback text,
  coins_awarded boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (task_id, student_id)
);

-- Storage bucket for classwork/homework attachments and student submissions
insert into storage.buckets (id, name, public)
values ('apex-files', 'apex-files', true)
on conflict (id) do nothing;
