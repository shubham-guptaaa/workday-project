import { useState, useEffect, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import {
  Upload, FileText, CheckCircle, RefreshCw,
  User, Mail, Phone, MapPin, Link2, Code, Briefcase, GraduationCap,
  Edit3, Save, X, Zap, LogOut, ChevronDown, ChevronUp, ExternalLink
} from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadResume, getResume, getResumeStatus, updateResumeData } from '../api/resume.api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getProfileCompleteness, getInitials, truncate } from '../utils/formatters.js';
import './Dashboard.css';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [resume, setResume] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const [status, setStatus] = useState('loading');
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expandedSection, setExpandedSection] = useState(null);

  useEffect(() => { loadResume(); }, []);

  async function loadResume() {
    try {
      const res = await getResume();
      const r = res.data.resume;
      setResume(r);
      if (r.parsingStatus === 'completed') { setParsedData(r.parsedData); setStatus('completed'); }
      else if (r.parsingStatus === 'processing') { setStatus('processing'); startPolling(r._id); }
      else if (r.parsingStatus === 'failed') setStatus('failed');
    } catch (err) {
      setStatus(err.response?.status === 404 ? 'no_resume' : 'failed');
    }
  }

  const startPolling = useCallback((resumeId) => {
    const interval = setInterval(async () => {
      try {
        const res = await getResumeStatus(resumeId);
        if (res.data.status === 'completed') {
          clearInterval(interval); setParsedData(res.data.parsedData); setStatus('completed');
          toast.success('Resume parsed successfully!');
        } else if (res.data.status === 'failed') {
          clearInterval(interval); setStatus('failed');
          toast.error('Resume parsing failed. Try uploading again.');
        }
      } catch { clearInterval(interval); }
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const onDrop = useCallback(async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;
    setUploading(true); setStatus('loading');
    try {
      const res = await uploadResume(file);
      setStatus('processing');
      toast.success('Resume uploaded! Parsing...');
      startPolling(res.data.resumeId);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
      setStatus('no_resume');
    } finally { setUploading(false); }
  }, [startPolling]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'application/msword': ['.doc'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    maxFiles: 1, disabled: uploading,
  });

  const startEdit = () => { setEditData(JSON.parse(JSON.stringify(parsedData))); setEditing(true); };
  const cancelEdit = () => { setEditData(null); setEditing(false); };
  const saveEdit = async () => {
    setSaving(true);
    try {
      await updateResumeData(resume._id, editData);
      setParsedData(editData); setEditing(false); setEditData(null);
      toast.success('Profile updated!');
    } catch { toast.error('Failed to save changes'); } finally { setSaving(false); }
  };

  const data = editing ? editData : parsedData;
  const completeness = getProfileCompleteness(parsedData);

  const updateField = (path, value) => {
    const updated = { ...editData };
    const keys = path.split('.');
    let obj = updated;
    for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
    obj[keys[keys.length - 1]] = value;
    setEditData(updated);
  };

  const toggleSection = (s) => setExpandedSection(expandedSection === s ? null : s);

  return (
    <div className="dashboard-page">
      {/* ── Header ───────────────────────────────────────────────── */}
      <header className="dashboard-header">
        <div className="container dash-header-inner">
          <div className="dash-logo">
            <div className="dash-logo-icon"><Zap size={20} /></div>
            <span>Job Autofill</span>
          </div>
          <div className="dash-user">
            <div className="dash-avatar">{getInitials(user?.name)}</div>
            <span className="dash-username">{user?.name}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => { logout(); navigate('/login'); }}>
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="container dashboard-main animate-in">
        {/* ── Hero ─────────────────────────────────────────────── */}
        <div className="dash-hero">
          <div className="dash-hero-text">
            <h1>Your Autofill Profile</h1>
            <p>Upload your resume and let AI fill job applications for you in seconds.</p>
          </div>
          {status === 'completed' && (
            <button className="btn btn-secondary" onClick={() => navigate('/profile')}>
              <Edit3 size={14} /> Edit Full Profile
            </button>
          )}
        </div>

        {/* ── Completeness Bar ──────────────────────────────────── */}
        {status === 'completed' && (
          <div className="completeness-bar-wrap animate-in">
            <div className="completeness-label">
              <span>Profile completeness</span>
              <span className={`completeness-pct ${completeness >= 80 ? 'pct-green' : completeness >= 50 ? 'pct-yellow' : 'pct-red'}`}>
                {completeness}%
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${completeness}%` }} />
            </div>
          </div>
        )}

        {/* ── Upload Zone ────────────────────────────────────────── */}
        <div className="section-card">
          <div className="section-header">
            <FileText size={18} />
            <h2>Resume</h2>
            {status === 'completed' && <span className="badge badge-green">✓ Parsed</span>}
            {status === 'processing' && <span className="badge badge-blue">Parsing…</span>}
            {status === 'failed' && <span className="badge badge-red">Failed</span>}
            {status === 'no_resume' && <span className="badge badge-yellow">Not uploaded</span>}
          </div>

          <div
            {...getRootProps()}
            className={`dropzone ${isDragActive ? 'dropzone--active' : ''} ${uploading ? 'dropzone--disabled' : ''}`}
          >
            <input {...getInputProps()} />
            <div className="dropzone-icon">
              {uploading ? <RefreshCw size={28} className="spin-icon" /> : <Upload size={28} />}
            </div>
            <div className="dropzone-text">
              {uploading ? <><strong>Uploading…</strong><span>Please wait</span></> :
               isDragActive ? <><strong>Drop your resume here</strong></> :
               <><strong>{status === 'completed' ? 'Drop to replace resume' : 'Drop resume or click to browse'}</strong>
                 <span>PDF, DOC, DOCX — Max 10 MB</span></>}
            </div>
          </div>

          {status === 'processing' && (
            <div className="parsing-progress">
              <div className="progress-bar"><div className="progress-fill progress-indeterminate" /></div>
              <span>Extracting fields from your resume…</span>
            </div>
          )}
        </div>

        {/* ── Parsed Profile ─────────────────────────────────────── */}
        {status === 'completed' && data && (
          <div className="section-card animate-in">
            <div className="section-header">
              <User size={18} />
              <h2>Extracted Profile</h2>
              <div className="section-actions">
                {editing ? (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={cancelEdit}><X size={14} /> Cancel</button>
                    <button className="btn btn-primary btn-sm" onClick={saveEdit} disabled={saving}>
                      {saving ? <div className="spinner" style={{width:14,height:14}} /> : <Save size={14} />}
                      Save
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-secondary btn-sm" onClick={startEdit}><Edit3 size={14} /> Quick Edit</button>
                    <button className="btn btn-secondary btn-sm" onClick={() => navigate('/profile')}>
                      <ExternalLink size={14} /> Full Edit
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="profile-grid">
              <InfoSection icon={<User size={15} />} title="Personal Info">
                <InfoRow label="First Name" icon={<User size={12} />} value={data.firstName} editing={editing} onChange={v => updateField('firstName', v)} />
                <InfoRow label="Last Name"  icon={<User size={12} />} value={data.lastName}  editing={editing} onChange={v => updateField('lastName', v)} />
                <InfoRow label="Email"      icon={<Mail size={12} />} value={data.email}     editing={editing} onChange={v => updateField('email', v)} />
                <InfoRow label="Phone"      icon={<Phone size={12} />} value={data.phone}    editing={editing} onChange={v => updateField('phone', v)} />
                <InfoRow label="City"       icon={<MapPin size={12} />} value={data.location?.city}  editing={editing} onChange={v => updateField('location.city', v)} />
                <InfoRow label="State"      icon={<MapPin size={12} />} value={data.location?.state} editing={editing} onChange={v => updateField('location.state', v)} />
              </InfoSection>

              <InfoSection icon={<Link2 size={15} />} title="Links">
                <InfoRow label="LinkedIn"  icon={<Link2 size={12} />} value={data.links?.linkedin}  editing={editing} onChange={v => updateField('links.linkedin', v)} />
                <InfoRow label="GitHub"    icon={<Code size={12} />}  value={data.links?.github}    editing={editing} onChange={v => updateField('links.github', v)} />
                <InfoRow label="Portfolio" icon={<Link2 size={12} />} value={data.links?.portfolio} editing={editing} onChange={v => updateField('links.portfolio', v)} />
              </InfoSection>
            </div>

            <CollapsibleSection icon={<Code size={15} />} title="Skills" count={data.skills?.length} expanded={expandedSection === 'skills'} onToggle={() => toggleSection('skills')}>
              <div className="skills-grid">
                {data.skills?.map((skill, i) => <span key={i} className="skill-tag">{skill}</span>)}
              </div>
            </CollapsibleSection>

            <CollapsibleSection icon={<Briefcase size={15} />} title="Work Experience" count={data.workExperience?.length} expanded={expandedSection === 'experience'} onToggle={() => toggleSection('experience')}>
              {data.workExperience?.map((exp, i) => (
                <div key={i} className="exp-entry">
                  <div className="exp-header">
                    <div>
                      <div className="exp-title">{exp.title || '—'}</div>
                      <div className="exp-company">{exp.company || '—'}</div>
                    </div>
                    <div className="exp-dates">{exp.startDate} — {exp.isCurrent ? 'Present' : exp.endDate}</div>
                  </div>
                  {exp.description && <p className="exp-desc">{truncate(exp.description, 200)}</p>}
                </div>
              ))}
            </CollapsibleSection>

            <CollapsibleSection icon={<GraduationCap size={15} />} title="Education" count={data.education?.length} expanded={expandedSection === 'education'} onToggle={() => toggleSection('education')}>
              {data.education?.map((edu, i) => (
                <div key={i} className="exp-entry">
                  <div className="exp-header">
                    <div>
                      <div className="exp-title">{edu.degree} {edu.field && `in ${edu.field}`}</div>
                      <div className="exp-company">{edu.institution || '—'}</div>
                    </div>
                    <div className="exp-dates">{edu.graduationYear || '—'}</div>
                  </div>
                  {edu.gpa && <p className="exp-desc">GPA: {edu.gpa}</p>}
                </div>
              ))}
            </CollapsibleSection>
          </div>
        )}

        {/* ── Extension CTA ──────────────────────────────────────── */}
        {status === 'completed' && (
          <div className="extension-cta animate-in">
            <div className="cta-icon"><Zap size={24} /></div>
            <div>
              <h3>Extension Ready</h3>
              <p>Navigate to a Workday or Greenhouse job application and click the ⚡ extension icon to autofill.</p>
            </div>
            <CheckCircle size={20} style={{ color: 'var(--success)', flexShrink: 0 }} />
          </div>
        )}

        {/* ── No Resume Prompt ───────────────────────────────────── */}
        {status === 'no_resume' && (
          <div className="no-resume-hint animate-in">
            <div className="no-resume-icon">📄</div>
            <h3>No resume yet</h3>
            <p>Drop your PDF or DOCX above to get started. We'll extract all your information automatically.</p>
          </div>
        )}
      </main>
    </div>
  );
}

function InfoSection({ icon, title, children }) {
  return (
    <div className="info-section">
      <div className="info-section-header">{icon}<span>{title}</span></div>
      <div className="info-rows">{children}</div>
    </div>
  );
}

function InfoRow({ label, icon, value, editing, onChange }) {
  return (
    <div className="info-row">
      <span className="info-label">{icon}{label}</span>
      {editing
        ? <input type="text" value={value || ''} onChange={e => onChange(e.target.value)} className="info-edit-input" />
        : <span className="info-value">{value || <span className="info-empty">—</span>}</span>}
    </div>
  );
}

function CollapsibleSection({ icon, title, count, expanded, onToggle, children }) {
  return (
    <div className="collapsible-section">
      <button className="collapsible-header" onClick={onToggle}>
        {icon}
        <span>{title}</span>
        {count > 0 && <span className="badge badge-purple">{count}</span>}
        <span className="collapsible-chevron">{expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
      </button>
      {expanded && <div className="collapsible-body">{children}</div>}
    </div>
  );
}
