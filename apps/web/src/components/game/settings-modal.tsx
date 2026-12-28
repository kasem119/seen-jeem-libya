import { useState } from "react";
import type { MatchSettings } from "@sjl/shared";
import { Modal } from "../ui/modal";
import { Button } from "../ui/button";
import { ar } from "./copy-ar";
export function SettingsModal({
  initial,
  save,
  close,
}: {
  initial: MatchSettings;
  save: (x: MatchSettings) => void;
  close: () => void;
}) {
  const [x, set] = useState(initial);
  return (
    <Modal title={ar.settings} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(x);
          close();
        }}
      >
        <h2>{ar.settings}</h2>
        {(["answerSeconds", "stealSeconds"] as const).map((k) => (
          <label className="option" key={k}>
            {ar[k]}
            <input
              type="number"
              dir="ltr"
              required
              min={1}
              max={600}
              defaultValue={x[k]}
              onChange={(e) => set({ ...x, [k]: e.target.valueAsNumber })}
            />
          </label>
        ))}
        {(["stealEnabled", "sfxEnabled", "reducedMotion"] as const).map((k) => (
          <label className="option" key={k}>
            {ar[k]}
            <input
              type="checkbox"
              checked={x[k]}
              onChange={() => set({ ...x, [k]: !x[k] })}
            />
          </label>
        ))}
        <div className="row">
          <Button type="submit" variant="primary">
            {ar.save}
          </Button>
          <Button onClick={close}>{ar.cancel}</Button>
        </div>
      </form>
    </Modal>
  );
}
