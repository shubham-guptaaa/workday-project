import { useState, useEffect, useCallback, useRef } from 'react';
import { getResume, getResumeStatus, uploadResume, updateResumeData } from '../api/resume.api.js';
import toast from 'react-hot-toast';

/**
 * useResume — manages resume state, upload, polling, and edit workflow.
 */
export function useResume() {
  const [resume, setResume] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | no_resume | processing | completed | failed
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const pollRef = useRef(null);

  // ── Load on mount ────────────────────────────────────────────────
  useEffect(() => {
    load();
    return () => stopPolling();
  }, []);

  async function load() {
    try {
      setStatus('loading');
      const res = await getResume();
      const r = res.data.resume;
      setResume(r);
      if (r.parsingStatus === 'completed') {
        setParsedData(r.parsedData);
        setStatus('completed');
      } else if (r.parsingStatus === 'processing') {
        setStatus('processing');
        startPolling(r._id);
      } else if (r.parsingStatus === 'failed') {
        setStatus('failed');
      }
    } catch (err) {
      setStatus(err.response?.status === 404 ? 'no_resume' : 'failed');
    }
  }

  // ── Polling ──────────────────────────────────────────────────────
  function startPolling(resumeId) {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await getResumeStatus(resumeId);
        if (res.data.status === 'completed') {
          stopPolling();
          setParsedData(res.data.parsedData);
          setStatus('completed');
          toast.success('Resume parsed successfully!');
        } else if (res.data.status === 'failed') {
          stopPolling();
          setStatus('failed');
          toast.error('Resume parsing failed. Please try again.');
        }
      } catch {
        stopPolling();
        setStatus('failed');
      }
    }, 2000);
  }

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  // ── Upload ───────────────────────────────────────────────────────
  const upload = useCallback(async (file) => {
    setUploading(true);
    setStatus('processing');
    try {
      const res = await uploadResume(file);
      startPolling(res.data.resumeId);
      toast.success('Resume uploaded! Parsing in progress...');
      return { success: true };
    } catch (err) {
      setStatus('no_resume');
      const msg = err.response?.data?.message || 'Upload failed';
      toast.error(msg);
      return { success: false, error: msg };
    } finally {
      setUploading(false);
    }
  }, []);

  // ── Save edits ───────────────────────────────────────────────────
  const save = useCallback(async (editedData) => {
    if (!resume?._id) return;
    setSaving(true);
    try {
      await updateResumeData(resume._id, editedData);
      setParsedData(editedData);
      toast.success('Profile updated!');
      return { success: true };
    } catch {
      toast.error('Failed to save changes.');
      return { success: false };
    } finally {
      setSaving(false);
    }
  }, [resume]);

  return { resume, parsedData, status, uploading, saving, upload, save, reload: load };
}
