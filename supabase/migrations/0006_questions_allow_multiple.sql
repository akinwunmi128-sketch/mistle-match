-- Q&A support: allow multiple anonymous questions per assignment.
-- The original questions table is created in 0001_init.sql.
-- Apply after 0001-0005.

-- Keep question/answer content bounded (idempotent).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'questions_question_text_len'
  ) then
    alter table public.questions
      add constraint questions_question_text_len
      check (char_length(trim(question_text)) between 1 and 500);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'questions_answer_text_len'
  ) then
    alter table public.questions
      add constraint questions_answer_text_len
      check (answer_text is null or char_length(trim(answer_text)) between 1 and 1000);
  end if;
end $$;

-- Helpful indexes for match-page lookups.
create index if not exists questions_sender_participant_id_idx on public.questions (sender_participant_id);
create index if not exists questions_assignment_id_created_at_idx on public.questions (assignment_id, created_at desc);
