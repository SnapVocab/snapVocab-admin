import React, { useState } from 'react';
import { Button, Drawer, Field, fieldControl } from '../../components/ui';
import { contentErrorText, wordDraftErrors, wordFields, type WordDraft } from '../../domains/admin-content/mappers';
import { useCreateWord } from '../../domains/admin-content/queries';
import { ApiClientError } from '../../lib/api-client';
import { WordFields } from './WordDrawer';

export function CreateWordDrawer({ onClose, onOpenWord, onCreated }: {
  onClose: () => void;
  onOpenWord: (id: number) => void;
  onCreated: (id: number, word: string) => void;
}) {
  const [word, setWord] = useState('');
  const [draft, setDraft] = useState<WordDraft>({ ipa: [], vi: [''], meanings: [] });
  const [submitted, setSubmitted] = useState(false);
  const create = useCreateWord();
  const errors = wordDraftErrors(draft);
  const wordError = word.trim() ? undefined : 'Nhập từ tiếng Anh.';
  const conflict = create.error instanceof ApiClientError && create.error.code === 'WORD_ALREADY_EXISTS'
    ? create.error.details as { wordId?: number } | undefined : undefined;

  function save() {
    setSubmitted(true);
    if (wordError || Object.keys(errors).length) return;
    create.mutate({ word: word.trim(), ...wordFields(draft) }, {
      onSuccess: (saved) => onCreated(saved.wordId!, saved.word),
    });
  }

  function cancel() {
    const dirty = word.trim() || draft.vi.some(v => v.trim()) || draft.ipa.length || draft.meanings.length;
    if (!dirty || window.confirm('Bỏ từ đang soạn?')) onClose();
  }

  return (
    <Drawer title="Thêm từ" onClose={cancel} busy={create.isPending} width="lg"
      footer={<><Button onClick={cancel} disabled={create.isPending}>Hủy</Button>
        <Button variant="primary" onClick={save} loading={create.isPending}>Lưu từ</Button></>}>
      <fieldset disabled={create.isPending} className="min-w-0 space-y-4">
        <Field label="Từ tiếng Anh" required error={submitted ? wordError : undefined}>
          <input className={fieldControl} value={word} maxLength={191} data-autofocus
            onChange={(e) => { setWord(e.target.value); create.reset(); }} />
        </Field>
        <WordFields draft={draft} setDraft={setDraft} errors={submitted ? errors : {}} />
      </fieldset>
      {create.isError && <div role="alert" className="space-y-2 text-sm text-danger-dark">
        <p>{contentErrorText(create.error)}</p>
        {conflict?.wordId && <Button size="sm" onClick={() => onOpenWord(conflict.wordId!)}>Mở từ đã có</Button>}
      </div>}
    </Drawer>
  );
}
