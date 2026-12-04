import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ConfirmSpend from './ConfirmSpend';
import CogSpinner from './CogSpinner';
import { vaultCall, type Account } from '../lib/account';
import { MAX_VACATIONS, ROOMS_FOR_VACATION, roomCount, vacationRecipe, vacationWindow, type VaultHome } from '../lib/vaultHome';
import type { VacationChoice, VacationOffer } from './VaultHome';

/**
 * Turning a discovered, cleared place into a vacation vault (from the map, the list of places, or the discovered places on the Data tab): shows what it costs, a random
 * mix of 8 pieces of loot, and asks. With all four vacation vaults used, it first asks which one this place takes over (the vault, with its rooms and furniture, moves).
 */
export default function VacationAsk({ choice, offer, account, onClose, onDone }: { choice: VacationChoice; offer: VacationOffer; account: Account; onClose: () => void; onDone: () => void }) {
  const [vault, setVault] = useState<VaultHome | null>(null);
  const [problem, setProblem] = useState('');
  const [replace, setReplace] = useState<string | null>(null);
  /** The four digits the vault is given (it is on the door in its picture), as the home vault is given one. */
  const [num, setNum] = useState('');
  const [numberDone, setNumberDone] = useState(false);
  const full = offer.count >= MAX_VACATIONS;

  useEffect(() => {
    let off = false;
    void vaultCall({ action: 'visit' }).then((r) => {
      if (off) return;
      if (r.ok) setVault(r.vault); else setProblem('YOUR HOME VAULT COULD NOT BE READ. TRY AGAIN IN A MOMENT');
    });
    return () => { off = true; };
  }, []);

  const card = (body: React.ReactNode) => createPortal(
    <div className="rm-confirm rm-confirm-vault" role="alertdialog" aria-modal="true" aria-label="Vacation vault" onClick={onClose}>
      <div className="rm-confirm-card" onClick={(e) => e.stopPropagation()}>{body}</div>
    </div>,
    document.body,
  );

  if (problem) return card(<><h3>VACATION VAULT</h3><p>{problem}</p><div className="rm-confirm-row"><button type="button" className="rm-btn rm-btn-ghost" onClick={onClose}>CLOSE</button></div></>);
  if (!vault) return card(<><h3>VACATION VAULT</h3><p><CogSpinner /> READING YOUR VAULT…</p></>);
  if (roomCount(vault) < ROOMS_FOR_VACATION) {
    return card(<><h3>VACATION VAULT</h3><p>BUILD {ROOMS_FOR_VACATION} ROOMS IN YOUR HOME VAULT FIRST. YOU HAVE {roomCount(vault)}.</p><div className="rm-confirm-row"><button type="button" className="rm-btn rm-btn-ghost" onClick={onClose}>CLOSE</button></div></>);
  }
  if (full && !replace) {
    return card(
      <>
        <h3>WHICH ONE DOES IT REPLACE?</h3>
        <p>YOU HAVE ALL {MAX_VACATIONS} VACATION VAULTS. {choice.name.toUpperCase()} CAN TAKE OVER ONE OF THEM: ITS ROOMS AND FURNITURE MOVE WITH IT.</p>
        <ul className="rm-vh-types">
          {offer.mine.map((v) => <li key={v.placeId}><button type="button" onClick={() => setReplace(v.placeId)}><span>{v.name.toUpperCase()}</span></button></li>)}
        </ul>
        <div className="rm-confirm-row"><button type="button" className="rm-btn rm-btn-ghost" onClick={onClose}>CANCEL</button></div>
      </>,
    );
  }
  if (!numberDone) {
    return card(
      <>
        <h3>GIVE IT A VAULT NUMBER</h3>
        <p>{choice.name.toUpperCase()} BECOMES A VACATION VAULT. CHOOSE A FOUR-DIGIT NUMBER FOR IT (0000 TO 9999, ZEROS COUNT): IT GOES ON THE DOOR.</p>
        <input className="rm-vh-number" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoFocus value={num} placeholder="0000" aria-label="Vault number" onChange={(e) => setNum(e.target.value.replace(/\D/g, '').slice(0, 4))} />
        <div className="rm-confirm-row">
          <button type="button" className="rm-btn rm-btn-ghost" onClick={onClose}>CANCEL</button>
          <button type="button" className="rm-btn" disabled={num.length !== 4} onClick={() => setNumberDone(true)}>CONTINUE</button>
        </div>
      </>,
    );
  }
  return (
    <ConfirmSpend
      tone="vault" title={`MAKE ${choice.name.toUpperCase()} VAULT ${num}?`} what={choice.name.toUpperCase()} cost={vacationRecipe(vault, account.vacations.length, vacationWindow()) as never} have={account.loot as never} verb="UNLOCK"
      onClose={onClose}
      onConfirm={async (_q, _pay) => {
        const msg = await offer.unlock(choice.placeId, choice.icon, replace ?? undefined, Number(num));
        if (!msg) onDone();
        return msg;
      }}
    />
  );
}
