import { useRef, useId } from 'react';
import { Plus, X } from 'lucide-react';
import { Panel } from '../common';
import { Button } from './button';

export function ActionPanel({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <Panel
        title={title}
        sub={sub}
        action={
          <Button onClick={() => dialog.current?.showModal()}>
            <Plus size={16} />
            {title}
          </Button>
        }
      />
      <dialog
        className="action-dialog"
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">YOUR WORKSPACE</span>
            <h2 id={titleId}>{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={() => dialog.current?.close()}
          >
            <X size={19} />
          </button>
        </div>
        {children}
        <div className="dialog-footer">
          <span>Submit the form to save your changes.</span>
          <Button variant="outline" onClick={() => dialog.current?.close()}>
            Done
          </Button>
        </div>
      </dialog>
    </>
  );
}
