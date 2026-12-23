"use client";

import {
  useActionState,
  useEffect,
  startTransition,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionState } from "@/lib/actions/safe-action";

type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

function useToasted(state: ActionState, onSuccess?: () => void) {
  useEffect(() => {
    if (state.error) toast.error(state.error);
    if (state.success) {
      toast.success(state.success);
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

function HiddenFields({ hidden }: { hidden?: Record<string, string> }) {
  return Object.entries(hidden ?? {}).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

// Dialogue de saisie générique (étape 55) : les champs sont rendus côté
// serveur et passés en enfants, l'action est une server action.
export function FormDialog({
  action,
  trigger,
  title,
  description,
  hidden,
  submitLabel = "Enregistrer",
  testId,
  variant = "default",
  size = "default",
  children,
}: {
  action: FormAction;
  trigger: ReactNode;
  title: string;
  description?: string;
  hidden?: Record<string, string>;
  submitLabel?: string;
  testId?: string;
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    {}
  );
  useToasted(state, () => setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} data-testid={testId}>
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <HiddenFields hidden={hidden} />
          {children}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Enregistrement…" : submitLabel}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Bouton d'action en un clic (valider, refuser, supprimer…).
export function ActionButton({
  action,
  hidden,
  children,
  variant = "outline",
  testId,
  comment,
  ariaLabel,
}: {
  action: FormAction;
  hidden: Record<string, string>;
  children: ReactNode;
  variant?: "default" | "outline" | "ghost" | "destructive";
  testId?: string;
  // Affiche un champ « motif » optionnel à côté du bouton.
  comment?: string;
  ariaLabel?: string;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    {}
  );
  useToasted(state);

  return (
    <form action={formAction} className="inline-flex items-center gap-1.5">
      <HiddenFields hidden={hidden} />
      {comment ? (
        <input
          name="comment"
          placeholder={comment}
          aria-label={comment}
          className="h-8 w-36 rounded-full border border-input bg-transparent px-3 text-xs"
        />
      ) : null}
      <Button
        type="submit"
        size="sm"
        variant={variant}
        disabled={pending}
        data-testid={testId}
        aria-label={ariaLabel}
      >
        {children}
      </Button>
    </form>
  );
}

// Formulaire en ligne (étape 60) : même contrat que FormDialog, sans dialogue.
export function ActionForm({
  action,
  hidden,
  submitLabel = "Enregistrer",
  testId,
  className = "space-y-4",
  resetOnSuccess = false,
  children,
}: {
  action: FormAction;
  hidden?: Record<string, string>;
  submitLabel?: string;
  testId?: string;
  className?: string;
  // Formulaires d'ajout : on repart de champs vides après l'enregistrement.
  resetOnSuccess?: boolean;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    action,
    {}
  );
  const formRef = useRef<HTMLFormElement>(null);
  useToasted(state, resetOnSuccess ? () => formRef.current?.reset() : undefined);

  return (
    <form
      ref={formRef}
      action={formAction}
      // Envoi manuel : React ne vide pas le formulaire après l'action, la
      // saisie reste donc à l'écran, y compris quand elle est refusée.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      className={className}
    >
      <HiddenFields hidden={hidden} />
      {children}
      <Button type="submit" size="sm" disabled={pending} data-testid={testId}>
        {pending ? "Enregistrement…" : submitLabel}
      </Button>
    </form>
  );
}
