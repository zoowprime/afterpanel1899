'use client';
import { useState } from 'react';
import { Folders } from './BankParts';
import BankLoans from './BankLoans';
import BankOffice from './BankOffice';

/** Le bureau de la direction : dossier du client, et tenue de la banque pour ceux qui y travaillent. */
export default function BankDirection({ bank, me, act, busy, cities, loanDays }) {
  const pending = bank.office?.loans.filter((l) => l.status === 'pending').length ?? 0;
  const [tab, setTab] = useState(bank.office && (pending || !bank.account) ? 'dossiers' : 'prets');
  const tabs = [
    ...(bank.account ? [['prets', 'Emprunter']] : []),
    ...(bank.office ? [['dossiers', `Dossiers${pending ? ` · ${pending}` : ''}`], ['clients', 'Clients'], ['livre', 'Grand livre']] : []),
    ...(bank.role === 'boss' ? [['tarifs', 'Tarifs']] : []),
  ];
  return (
    <div className="bk-desk">
      {tabs.length > 1 && <Folders items={tabs} value={tab} onChange={setTab} />}
      {tab === 'prets' ? <BankLoans bank={bank} me={me} act={act} busy={busy} cities={cities} loanDays={loanDays} />
        : <BankOffice tab={tab} bank={bank} me={me} act={act} busy={busy} />}
    </div>
  );
}
