import { useEffect, useState } from "react";
import { isStorageFailing, onStorageFailureChange } from "../data/safeStorage";

export function StorageWarning() {
  const [visible, setVisible] = useState(isStorageFailing);

  // Shown each time saving starts failing and hidden again once saving works.
  useEffect(() => onStorageFailureChange(setVisible), []);

  if (!visible) return null;

  return (
    <aside className="storage-warning" role="alert">
      <div>
        <strong>Muutoksia ei voitu tallentaa</strong>
        <p>
          Selain ei hyväksynyt tallennusta. Tallennustila voi olla täynnä, tai yksityinen selaus estää sen.
          Viimeisimmät muutokset ovat tallessa vain niin kauan kuin Peluutin on auki. Ota varmuuskopio
          asetuksista ja poista vanhoja pelejä historiasta.
        </p>
      </div>
      <button type="button" onClick={() => setVisible(false)}>Selvä</button>
    </aside>
  );
}
