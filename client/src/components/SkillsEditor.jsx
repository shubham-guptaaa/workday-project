import { useState } from 'react';
import { X, Plus } from 'lucide-react';
import './SkillsEditor.css';

/**
 * SkillsEditor — inline add/remove skill tags with input.
 * @param {string[]} skills
 * @param {Function} onChange - called with updated skills array
 */
export default function SkillsEditor({ skills = [], onChange }) {
  const [input, setInput] = useState('');

  const addSkill = () => {
    const trimmed = input.trim();
    if (!trimmed || skills.includes(trimmed)) {
      setInput('');
      return;
    }
    onChange([...skills, trimmed]);
    setInput('');
  };

  const removeSkill = (skill) => {
    onChange(skills.filter((s) => s !== skill));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addSkill();
    }
    if (e.key === 'Backspace' && !input && skills.length > 0) {
      onChange(skills.slice(0, -1));
    }
  };

  return (
    <div className="skills-editor">
      <div className="skills-tags">
        {skills.map((skill) => (
          <span key={skill} className="skill-tag skill-tag--editable">
            {skill}
            <button
              type="button"
              className="skill-remove"
              onClick={() => removeSkill(skill)}
              aria-label={`Remove ${skill}`}
            >
              <X size={10} />
            </button>
          </span>
        ))}
        <div className="skill-input-wrap">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={addSkill}
            placeholder="Add skill…"
            className="skill-input"
          />
        </div>
      </div>
      <p className="skills-hint">Press Enter or comma to add · Backspace to remove last</p>
    </div>
  );
}
