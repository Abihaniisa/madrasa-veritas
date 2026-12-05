/**
 * Student registry: list, enroll, edit, delete.
 * The enrollment form is an inline component to keep file count low.
 */

import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, type Student, type Gender, type EnrollInput } from './api';
import { SCHOOL, CLASSES } from './config';

interface Props {
  onLogout: () => void;
}

export default function Dashboard({ onLogout }: Props) {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [editing, setEditing] = useState<Student | null>(null);
  const [showForm, setShowForm] = useState(false);
  const navigate = useNavigate();

  const refresh = () =>
    api
      .listStudents()
      .then(setStudents)
      .catch(() => setStudents([]));

  useEffect(() => {
    refresh();
  }, []);

  async function remove(student: Student) {
    if (!confirm(`Delete ${student.name}? Their admission letter will also be removed.`)) return;
    await api.remove(student.id);
    refresh();
  }

  function openEnroll() {
    setEditing(null);
    setShowForm(true);
  }

  function openEdit(student: Student) {
    setEditing(student);
    setShowForm(true);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-mark sm">{SCHOOL.initials}</div>
          <div>
            <div className="brand-title">{SCHOOL.name}</div>
            <div className="brand-subtitle">Administrator</div>
          </div>
        </div>
        <button className="btn btn-ghost" onClick={onLogout}>
          Sign out
        </button>
      </header>

      <main className="page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Student Registry</h1>
            <p className="page-subtitle">{students?.length ?? 0} enrolled</p>
          </div>
          <button className="btn btn-primary" onClick={openEnroll}>
            + Enroll Student
          </button>
        </div>

        {students === null && <div className="empty">Loading…</div>}

        {students && students.length === 0 && (
          <div className="card empty">
            <div className="empty-title">No students yet</div>
            <div className="empty-text">
              Enroll the first student to generate their admission letter.
            </div>
          </div>
        )}

        {students && students.length > 0 && (
          <div className="card list">
            {students.map((s) => (
              <div className="student-row" key={s.id}>
                <div className="student-main">
                  <div className="student-name">{s.name}</div>
                  <div className="student-meta">
                    {s.regNo} · {s.className} · {s.gender} · NIN {s.nin}
                  </div>
                </div>
                <div className="student-actions">
                  <button
                    className="btn btn-sm btn-secondary"
                    onClick={() => navigate(`/students/${s.id}/certificate`)}
                  >
                    View
                  </button>
                  <button className="btn btn-sm btn-secondary" onClick={() => openEdit(s)}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(s)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showForm && (
        <EnrollDialog
          initial={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false);
            refresh();
          }}
        />
      )}
    </div>
  );
}

function EnrollDialog({
  initial,
  onClose,
  onSaved,
}: {
  initial: Student | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [nin, setNin] = useState(initial?.nin ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [gender, setGender] = useState<Gender>(initial?.gender ?? 'Male');
  const [className, setClassName] = useState<string>(initial?.className ?? CLASSES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const payload: EnrollInput = {
      name: name.trim(),
      nin,
      phone: phone.trim(),
      gender,
      className,
    };

    try {
      if (initial) await api.update(initial.id, payload);
      else await api.enroll(payload);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal-title">{initial ? 'Update Student' : 'Enroll Student'}</h2>

        <form onSubmit={submit} className="form-stack">
          <div className="field">
            <label>Full Name</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>NIN (11 digits)</label>
            <input
              className="input"
              value={nin}
              onChange={(e) => setNin(e.target.value.replace(/\D/g, '').slice(0, 11))}
              inputMode="numeric"
              maxLength={11}
              required
            />
          </div>

          <div className="field">
            <label>Phone</label>
            <input
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              required
            />
          </div>

          <div className="field">
            <label>Gender</label>
            <div className="segmented">
              {(['Male', 'Female'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`segment${gender === g ? ' is-active' : ''}`}
                  onClick={() => setGender(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Class</label>
            <select
              className="input"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
            >
              {CLASSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          {error && <div className="notice">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving…' : initial ? 'Update' : 'Enroll'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
