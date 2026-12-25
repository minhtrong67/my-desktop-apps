import { Button } from "./Button";
import { Dialog } from "./Dialog";

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: Props) {
  return (
    <Dialog
      open={props.open}
      title={props.title}
      width={440}
      onClose={props.onCancel}
      footer={
        <>
          <Button onClick={props.onCancel}>Cancel</Button>
          <Button variant={props.danger ? "danger" : "primary"} onClick={props.onConfirm}>{props.confirmLabel}</Button>
        </>
      }
    >
      <p class="m-0 py-2 text-fg-2">{props.message}</p>
    </Dialog>
  );
}
