import { Modal } from "./modal";
import { Button } from "./button";
import { ar } from "../game/copy-ar";
export function ConfirmDialog({
  title,
  close,
  accept,
}: {
  title: string;
  close: () => void;
  accept: () => void;
}) {
  return (
    <Modal title={title} close={close}>
      <h2>{title}</h2>
      <div className="row">
        <Button onClick={close}>{ar.cancel}</Button>
        <Button variant="primary" onClick={accept}>
          {ar.confirm}
        </Button>
      </div>
    </Modal>
  );
}
