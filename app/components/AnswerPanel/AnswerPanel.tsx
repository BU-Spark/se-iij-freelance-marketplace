import styles from './AnswerPanel.module.css';

type AnswerPanelProps = {
  title: string;
  /** why they passed, shown as chips */
  reasons?: string[];
  /** their feedback or the changes they proposed */
  text?: string;
};

/** What a freelancer sent with an answer, as both they and the editor read it */
export default function AnswerPanel({ title, reasons = [], text }: AnswerPanelProps) {
  return (
    <div className={styles.panel}>
      <p className={styles.title}>{title}</p>
      {reasons.length > 0 && (
        <ul className={styles.chips}>
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {text && <p className={styles.text}>{text}</p>}
    </div>
  );
}
