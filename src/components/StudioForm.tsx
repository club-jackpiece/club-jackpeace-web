import { useState, type FormEvent } from 'react';
import * as api from '../lib/api';
import { translateError } from '../lib/errors';
import type { Studio } from '../types';

const EMPTY: api.StudioInput = {
  name: '',
  field: '',
  description: '',
  location: '',
  hours: '',
  contact: '',
};

/** 스튜디오 등록/수정 폼 */
export function StudioForm({
  ownerId,
  initial,
  onDone,
}: {
  ownerId: string;
  initial?: Studio;
  onDone: (studio: Studio | null) => void;
}) {
  const [values, setValues] = useState<api.StudioInput>(
    initial
      ? {
          name: initial.name,
          field: initial.field,
          description: initial.description,
          location: initial.location,
          hours: initial.hours,
          contact: initial.contact,
        }
      : EMPTY
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof api.StudioInput) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!values.name.trim()) return setError('스튜디오 이름을 입력해 주세요.');
    setBusy(true);
    try {
      if (initial) {
        await api.updateStudio(initial.id, values);
        onDone(null);
      } else {
        const created = await api.createStudio(ownerId, values);
        onDone(created);
      }
    } catch (err) {
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="field-label" htmlFor="st-name">
          스튜디오 / 브랜드 이름
        </label>
        <input
          id="st-name"
          className="field"
          value={values.name}
          onChange={set('name')}
          maxLength={80}
          placeholder="예: JACKPEACE ARCHIVE"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="st-field">
            분야
          </label>
          <input
            id="st-field"
            className="field"
            value={values.field}
            onChange={set('field')}
            maxLength={80}
            placeholder="예: Archive · Apparel"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="st-location">
            지역
          </label>
          <input
            id="st-location"
            className="field"
            value={values.location}
            onChange={set('location')}
            maxLength={80}
            placeholder="예: 서울 · 온라인"
          />
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="st-desc">
          소개
        </label>
        <textarea
          id="st-desc"
          className="field"
          rows={4}
          value={values.description}
          onChange={set('description')}
          maxLength={2000}
          placeholder="어떤 일을 하는 곳인지, 어떤 예약을 받는지 적어 주세요."
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="field-label" htmlFor="st-hours">
            운영 시간
          </label>
          <input
            id="st-hours"
            className="field"
            value={values.hours}
            onChange={set('hours')}
            maxLength={80}
            placeholder="예: 화–토 10:00–18:00"
          />
        </div>
        <div>
          <label className="field-label" htmlFor="st-contact">
            연락 방법
          </label>
          <input
            id="st-contact"
            className="field"
            value={values.contact}
            onChange={set('contact')}
            maxLength={120}
            placeholder="예: 인스타 DM"
          />
        </div>
      </div>

      {error && <p className="form-error">{error}</p>}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? '저장 중…' : initial ? '수정 저장' : '스튜디오 등록'}
      </button>
    </form>
  );
}
