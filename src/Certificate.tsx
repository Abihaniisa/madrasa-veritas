/**
 * Printable admission letter.
 * Renders a student record in the school's certificate layout.
 * Nothing Veritas-specific lives here.
 */

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api, type Student } from './api';
import { SCHOOL, formatDate } from './config';

export default function Certificate() {
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<Student | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .getStudent(id)
      .then(setStudent)
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="boot">Error: {error}</div>;
  if (!student) return <div className="boot">Loading…</div>;

  return (
    <>
      <div className="cert-toolbar">
        <Link to="/dashboard" className="btn btn-ghost">
          ← Back
        </Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <div className="cert-page">
        <header className="cert-header">
          <div className="brand-mark sm">{SCHOOL.initials}</div>
          <div className="cert-header-text">
            <div className="cert-school">{SCHOOL.name}</div>
            <div className="cert-document">Admission Letter</div>
          </div>
          <div className="brand-mark sm is-hidden">{SCHOOL.initials}</div>
        </header>

        <div className="cert-body">
          <aside className="cert-record">
            <h2>Admission Record</h2>
            <div className="record-field record-name">
              <span>Student</span>
              <b>{student.name}</b>
            </div>
            <div className="record-field">
              <span>Reg. No.</span>
              <b>{student.regNo}</b>
            </div>
            <div className="record-field">
              <span>Class</span>
              <b>{student.className}</b>
            </div>
            <div className="record-field">
              <span>Gender</span>
              <b>{student.gender}</b>
            </div>
            <div className="record-field">
              <span>Mode</span>
              <b>{student.mode}</b>
            </div>
            <div className="record-field">
              <span>Session</span>
              <b>{student.session}</b>
            </div>
            <div className="record-field">
              <span>Admission Date</span>
              <b>{formatDate(student.enrolledAt)}</b>
            </div>
          </aside>

          <section className="cert-letter">
            <div className="cert-meta">
              <span>Ref: {student.regNo}</span>
              <span>Date issued: {formatDate(student.enrolledAt)}</span>
            </div>
            <div className="cert-to">To: {student.name}</div>

            <p>
              This is to confirm that <strong>{student.name}</strong> has been admitted to{' '}
              {SCHOOL.name} with effect from <strong>{formatDate(student.enrolledAt)}</strong>,
              placed in <strong>{student.className}</strong>, in <strong>{student.mode}</strong>{' '}
              mode, for the <strong>{student.session}</strong> academic session.
            </p>

            <p>
              The student's registration number is <strong>{student.regNo}</strong> — the
              permanent identifier at the school. It does not change.
            </p>

            <p>
              This letter is a permanent record of admission and may be reprinted at any
              time.
            </p>

            <p>We welcome {student.name} to the school.</p>
          </section>
        </div>

        <div className="cert-signatures">
          <div className="signature">
            {SCHOOL.admissionOfficer}
            <span>Signature &amp; Date</span>
          </div>
          <div className="signature">
            {SCHOOL.headOfSchool}
            <span>Signature, Stamp &amp; Date</span>
          </div>
        </div>
      </div>
    </>
  );
}
