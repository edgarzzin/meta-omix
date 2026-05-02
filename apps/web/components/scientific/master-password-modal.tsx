"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRoundIcon, ShieldCheckIcon } from "lucide-react";
import { toast } from "sonner";

import { apiClient } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  MasterPasswordOperationResult,
  MasterPasswordStatus,
} from "@/lib/api-types";

const MIN_LENGTH = 12;

export function MasterPasswordGate() {
  // One-shot fetch on mount; never polls. The query is invalidated explicitly
  // by SetupMasterPassword/UnlockMasterPassword on success — there's no value
  // in re-checking the password status periodically and polling would add to
  // any rate-limit pressure if the API ever throttles.
  const status = useQuery<MasterPasswordStatus>({
    queryKey: ["settings", "master-password"],
    queryFn: () =>
      apiClient.get<MasterPasswordStatus>("/settings/master-password"),
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: 0,
  });
  const data = status.data;
  if (!data) return null;
  const blocking =
    !data.is_ready &&
    data.has_master_password_set &&
    !data.has_keyring_available;
  const setupNeeded = !data.has_master_password_set && !data.has_keyring_available;
  if (blocking) {
    return <UnlockMasterPassword />;
  }
  if (setupNeeded) {
    return <SetupMasterPassword />;
  }
  return null;
}

function SetupMasterPassword() {
  const qc = useQueryClient();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const setup = useMutation({
    mutationFn: (pw: string) =>
      apiClient.post<MasterPasswordOperationResult>(
        "/settings/master-password",
        { password: pw },
      ),
    onSuccess: () => {
      toast.success("Master password set. BYOK secrets are now encrypted.");
      qc.invalidateQueries({ queryKey: ["settings", "master-password"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tooShort = password.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;

  return (
    <Dialog open>
      <DialogContent
        className="max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <div className="mb-2 inline-flex size-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-soft-bg)] text-[var(--accent-default)]">
            <KeyRoundIcon className="size-5" />
          </div>
          <DialogTitle>Set up your master password</DialogTitle>
          <DialogDescription>
            We could not detect an OS keychain. To safely store your BYOK keys
            (Anthropic, OpenAI, etc.) we need a master password. It is hashed
            with Argon2id and never leaves your machine.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (tooShort || mismatch) return;
            setup.mutate(password);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="mp-pass">Master password</Label>
            <Input
              id="mp-pass"
              type="password"
              minLength={MIN_LENGTH}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
            <p className="text-[var(--text-xs)] text-[var(--fg-subtle)]">
              At least {MIN_LENGTH} characters. Choose a phrase you can
              remember — losing it means losing access to all stored BYOK keys.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="mp-confirm">Confirm</Label>
            <Input
              id="mp-confirm"
              type="password"
              minLength={MIN_LENGTH}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            {mismatch ? (
              <p
                className="text-[var(--text-xs)] text-[var(--accent-danger-fg)]"
                role="alert"
              >
                Passwords do not match.
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={tooShort || mismatch || setup.isPending}
              iconLeft={<ShieldCheckIcon className="size-3.5" />}
            >
              {setup.isPending ? "Setting up…" : "Set master password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UnlockMasterPassword() {
  const qc = useQueryClient();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const verify = useMutation({
    mutationFn: (pw: string) =>
      apiClient.post<MasterPasswordOperationResult>(
        "/settings/master-password/verify",
        { password: pw },
      ),
    onSuccess: (res) => {
      if (res.success) {
        toast.success("Unlocked.");
        qc.invalidateQueries({ queryKey: ["settings", "master-password"] });
        qc.invalidateQueries({ queryKey: ["settings", "providers"] });
      } else {
        setError(res.detail ?? "Incorrect master password.");
      }
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <Dialog open>
      <DialogContent
        className="max-w-md"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <div className="mb-2 inline-flex size-10 items-center justify-center rounded-[var(--radius-md)] bg-[var(--accent-soft-bg)] text-[var(--accent-default)]">
            <KeyRoundIcon className="size-5" />
          </div>
          <DialogTitle>Unlock master password</DialogTitle>
          <DialogDescription>
            Your stored BYOK keys are encrypted. Enter your master password to
            unlock them for this session.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            verify.mutate(password);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="mp-unlock">Master password</Label>
            <Input
              id="mp-unlock"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              required
            />
            {error ? (
              <p
                className="text-[var(--text-xs)] text-[var(--accent-danger-fg)]"
                role="alert"
              >
                {error}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="submit"
              disabled={!password || verify.isPending}
              iconLeft={<ShieldCheckIcon className="size-3.5" />}
            >
              {verify.isPending ? "Unlocking…" : "Unlock"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MasterPasswordRotateForm() {
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const rotate = useMutation({
    mutationFn: (vars: { old_password: string; new_password: string }) =>
      apiClient.post<MasterPasswordOperationResult>(
        "/settings/master-password/rotate",
        vars,
      ),
    onSuccess: (res) => {
      toast.success(
        `Password rotated. ${res.secrets_rewrapped} secret(s) re-encrypted.`,
      );
      setOldPw("");
      setNewPw("");
      setConfirm("");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tooShort = newPw.length < MIN_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== newPw;
  const sameAsOld = newPw === oldPw && oldPw.length > 0;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (tooShort || mismatch || sameAsOld) return;
        rotate.mutate({ old_password: oldPw, new_password: newPw });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="rot-old">Current password</Label>
        <Input
          id="rot-old"
          type="password"
          autoComplete="current-password"
          value={oldPw}
          onChange={(e) => setOldPw(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rot-new">New password</Label>
        <Input
          id="rot-new"
          type="password"
          minLength={MIN_LENGTH}
          autoComplete="new-password"
          value={newPw}
          onChange={(e) => setNewPw(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="rot-confirm">Confirm new password</Label>
        <Input
          id="rot-confirm"
          type="password"
          minLength={MIN_LENGTH}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
        {mismatch ? (
          <p
            className="text-[var(--text-xs)] text-[var(--accent-danger-fg)]"
            role="alert"
          >
            Passwords do not match.
          </p>
        ) : null}
        {sameAsOld ? (
          <p
            className="text-[var(--text-xs)] text-[var(--accent-danger-fg)]"
            role="alert"
          >
            New password must differ from the current one.
          </p>
        ) : null}
      </div>
      <Button
        type="submit"
        disabled={tooShort || mismatch || sameAsOld || rotate.isPending}
      >
        {rotate.isPending ? "Rotating…" : "Rotate master password"}
      </Button>
    </form>
  );
}
