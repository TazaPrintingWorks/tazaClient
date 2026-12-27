import { useState } from "react";
import { IconCheck, IconCopy, IconShieldLock } from "@tabler/icons-react";
import useModalLock from "@/component/lockedModal/useModalLock";
import "./ZipPasswordRevealModal.css";


export default function ZipPasswordRevealModal({ zipPassword, onClose }) {
  const [copied, setCopied] = useState(false);
  const { lockClassName, overlayProps, containerProps } = useModalLock(true, { autoFocus: false });

  const handleCopy = () => {
    navigator.clipboard.writeText(zipPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="zpr-overlay" role="presentation" {...overlayProps}>
      <div
        className={`zpr-container ${lockClassName}`.trim()}
        role="dialog"
        aria-modal="true"
        {...containerProps}
      >
        <div className="zpr-icon-wrap">
          <IconShieldLock size={28} stroke={1.8} />
        </div>
        <h3 className="zpr-title">Backup created successfully</h3>
        <p className="zpr-desc">
          Save this password now - it will <strong>not</strong> be shown again, and it's
          required to restore from this backup.
        </p>
        <div className="zpr-password-row">
          <code className="zpr-password">{zipPassword}</code>
          <button type="button" className="zpr-copy-btn" onClick={handleCopy}>
            {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
          </button>
        </div>
        <button type="button" className="zpr-done-btn" onClick={onClose}>
          I've saved it
        </button>
      </div>
    </div>
  );
}
