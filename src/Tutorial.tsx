export function TaskNameHint() {
  return <>
    <div className="intro-shade" aria-hidden="true"/>
    <aside id="task-name-tip">
      <svg aria-hidden="true" viewBox="0 0 90 100" fill="none" stroke="#ffd3a9" strokeWidth="2.2" strokeLinecap="round">
        <path d="M6 96 Q49 94 54 76 C59 54 29 66 45 75 Q71 86 78 7 M67 16 L78 5 L85 19"/>
      </svg>
      轻点这里，输入第一项任务的名称
    </aside>
  </>;
}
