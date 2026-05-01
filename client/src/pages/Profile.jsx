import { useState } from 'react';
import { User, Mail, Phone, MapPin, Link2, Code, Briefcase, GraduationCap, Save, ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Navbar from '../components/Navbar.jsx';
import SkillsEditor from '../components/SkillsEditor.jsx';
import { useResume } from '../hooks/useResume.js';
import { formatDateRange } from '../utils/formatters.js';
import './Profile.css';

export default function Profile() {
  const navigate = useNavigate();
  const { parsedData, resume, saving, save, status } = useResume();
  const [form, setForm] = useState(null);
  const [initialized, setInitialized] = useState(false);

  // Initialize form once parsedData loads
  if (parsedData && !initialized) {
    setForm(JSON.parse(JSON.stringify(parsedData)));
    setInitialized(true);
  }

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'no_resume') return <NoResumeScreen navigate={navigate} />;
  if (!form) return null;

  // ── Field updaters ──────────────────────────────────────────────

  const set = (path, value) => {
    setForm(prev => {
      const next = { ...prev };
      const keys = path.split('.');
      let obj = next;
      for (let i = 0; i < keys.length - 1; i++) {
        obj[keys[i]] = { ...obj[keys[i]] };
        obj = obj[keys[i]];
      }
      obj[keys[keys.length - 1]] = value;
      return next;
    });
  };

  // ── Work Experience helpers ─────────────────────────────────────

  const addExperience = () => {
    setForm(prev => ({
      ...prev,
      workExperience: [...(prev.workExperience || []), {
        title: '', company: '', location: '', startDate: '', endDate: '',
        isCurrent: false, description: ''
      }]
    }));
  };

  const updateExp = (i, field, value) => {
    setForm(prev => {
      const next = [...(prev.workExperience || [])];
      next[i] = { ...next[i], [field]: value };
      return { ...prev, workExperience: next };
    });
  };

  const removeExp = (i) => {
    setForm(prev => ({
      ...prev,
      workExperience: prev.workExperience.filter((_, idx) => idx !== i)
    }));
  };

  // ── Education helpers ───────────────────────────────────────────

  const addEducation = () => {
    setForm(prev => ({
      ...prev,
      education: [...(prev.education || []), {
        institution: '', degree: '', field: '', graduationYear: '', gpa: ''
      }]
    }));
  };

  const updateEdu = (i, field, value) => {
    setForm(prev => {
      const next = [...(prev.education || [])];
      next[i] = { ...next[i], [field]: value };
      return { ...prev, education: next };
    });
  };

  const removeEdu = (i) => {
    setForm(prev => ({
      ...prev,
      education: prev.education.filter((_, idx) => idx !== i)
    }));
  };

  // ── Save ────────────────────────────────────────────────────────

  const handleSave = async () => {
    const result = await save(form);
    if (result.success) navigate('/dashboard');
  };

  return (
    <div className="profile-page">
      <Navbar />
      <main className="container profile-main animate-in">
        <div className="profile-topbar">
          <button className="btn btn-secondary btn-sm" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={14} /> Back
          </button>
          <h1 className="profile-title">Edit Profile</h1>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <div className="spinner" style={{width:14,height:14}} /> : <Save size={14} />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>

        <div className="profile-sections">
          {/* ── Personal Info ──────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label"><User size={15} />Personal Information</div>
            <div className="form-grid">
              <Field label="First Name" value={form.firstName} onChange={v => set('firstName', v)} />
              <Field label="Last Name" value={form.lastName} onChange={v => set('lastName', v)} />
              <Field label="Email" type="email" value={form.email} onChange={v => set('email', v)} icon={<Mail size={13}/>} />
              <Field label="Phone" value={form.phone} onChange={v => set('phone', v)} icon={<Phone size={13}/>} />
              <Field label="City" value={form.location?.city} onChange={v => set('location.city', v)} icon={<MapPin size={13}/>} />
              <Field label="State / Province" value={form.location?.state} onChange={v => set('location.state', v)} icon={<MapPin size={13}/>} />
              <Field label="Country" value={form.location?.country} onChange={v => set('location.country', v)} icon={<MapPin size={13}/>} />
              <Field label="ZIP / Postal Code" value={form.location?.zip} onChange={v => set('location.zip', v)} />
            </div>
          </section>

          {/* ── Links ──────────────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label"><Link2 size={15} />Online Profiles</div>
            <div className="form-grid">
              <Field label="LinkedIn URL" value={form.links?.linkedin} onChange={v => set('links.linkedin', v)} icon={<Link2 size={13}/>} fullWidth />
              <Field label="GitHub URL" value={form.links?.github} onChange={v => set('links.github', v)} icon={<Code size={13}/>} fullWidth />
              <Field label="Portfolio / Website" value={form.links?.portfolio} onChange={v => set('links.portfolio', v)} icon={<Link2 size={13}/>} fullWidth />
            </div>
          </section>

          {/* ── Skills ─────────────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label"><Code size={15} />Skills</div>
            <SkillsEditor
              skills={form.skills || []}
              onChange={v => set('skills', v)}
            />
          </section>

          {/* ── Summary ────────────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label"><User size={15} />Professional Summary</div>
            <div className="form-group">
              <textarea
                value={form.summary || ''}
                onChange={e => set('summary', e.target.value)}
                rows={4}
                placeholder="Write a brief professional summary…"
              />
            </div>
          </section>

          {/* ── Work Experience ─────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label-row">
              <div className="section-label"><Briefcase size={15} />Work Experience</div>
              <button className="btn btn-secondary btn-sm" onClick={addExperience}>
                <Plus size={13} /> Add
              </button>
            </div>
            {(form.workExperience || []).map((exp, i) => (
              <div key={i} className="entry-card">
                <div className="entry-header">
                  <span className="entry-num">#{i + 1}</span>
                  <button className="entry-remove" onClick={() => removeExp(i)} aria-label="Remove">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="form-grid">
                  <Field label="Job Title" value={exp.title} onChange={v => updateExp(i, 'title', v)} />
                  <Field label="Company" value={exp.company} onChange={v => updateExp(i, 'company', v)} />
                  <Field label="Location" value={exp.location} onChange={v => updateExp(i, 'location', v)} />
                  <Field label="Start Date" value={exp.startDate} onChange={v => updateExp(i, 'startDate', v)} placeholder="e.g. Jan 2022" />
                  <Field label="End Date" value={exp.endDate} onChange={v => updateExp(i, 'endDate', v)} placeholder="e.g. Dec 2023 or Present" disabled={exp.isCurrent} />
                  <div className="form-group">
                    <label>
                      <input type="checkbox" checked={exp.isCurrent} onChange={e => updateExp(i, 'isCurrent', e.target.checked)} style={{marginRight:6}} />
                      Currently working here
                    </label>
                  </div>
                </div>
                <div className="form-group" style={{marginTop:8}}>
                  <label>Description</label>
                  <textarea value={exp.description} onChange={e => updateExp(i, 'description', e.target.value)} rows={3} placeholder="Key responsibilities and achievements…" />
                </div>
              </div>
            ))}
            {!form.workExperience?.length && (
              <p className="entry-empty">No work experience added yet. Click + Add to begin.</p>
            )}
          </section>

          {/* ── Education ──────────────────────────────────── */}
          <section className="profile-section">
            <div className="section-label-row">
              <div className="section-label"><GraduationCap size={15} />Education</div>
              <button className="btn btn-secondary btn-sm" onClick={addEducation}>
                <Plus size={13} /> Add
              </button>
            </div>
            {(form.education || []).map((edu, i) => (
              <div key={i} className="entry-card">
                <div className="entry-header">
                  <span className="entry-num">#{i + 1}</span>
                  <button className="entry-remove" onClick={() => removeEdu(i)} aria-label="Remove">
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="form-grid">
                  <Field label="Institution" value={edu.institution} onChange={v => updateEdu(i, 'institution', v)} fullWidth />
                  <Field label="Degree" value={edu.degree} onChange={v => updateEdu(i, 'degree', v)} placeholder="e.g. Bachelor, Master" />
                  <Field label="Field of Study" value={edu.field} onChange={v => updateEdu(i, 'field', v)} placeholder="e.g. Computer Science" />
                  <Field label="Graduation Year" value={edu.graduationYear} onChange={v => updateEdu(i, 'graduationYear', v)} placeholder="e.g. 2024" />
                  <Field label="GPA (optional)" value={edu.gpa} onChange={v => updateEdu(i, 'gpa', v)} />
                </div>
              </div>
            ))}
            {!form.education?.length && (
              <p className="entry-empty">No education entries yet. Click + Add to begin.</p>
            )}
          </section>
        </div>

        {/* ── Sticky Save ────────────────────────────────── */}
        <div className="profile-sticky-save">
          <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={saving}>
            {saving ? <div className="spinner" /> : <Save size={16} />}
            {saving ? 'Saving...' : 'Save All Changes'}
          </button>
        </div>
      </main>
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────────

function Field({ label, value, onChange, type = 'text', icon, fullWidth = false, placeholder = '', disabled = false }) {
  return (
    <div className={`form-group ${fullWidth ? 'form-group--full' : ''}`}>
      <label>{label}</label>
      <div className={icon ? 'input-with-icon' : ''}>
        {icon && <span className="input-icon">{icon}</span>}
        <input
          type={type}
          value={value || ''}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          style={icon ? { paddingLeft: '34px' } : {}}
        />
      </div>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh' }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  );
}

function NoResumeScreen({ navigate }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100vh', gap:16 }}>
      <p style={{ color:'var(--text-secondary)' }}>No resume found. Upload one first.</p>
      <button className="btn btn-primary" onClick={() => navigate('/dashboard')}>Go to Dashboard</button>
    </div>
  );
}
