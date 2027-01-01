import { useState } from 'react';
import { Button, Card, Message } from '../../components/ui.jsx';
import Field from '../../components/Field.jsx';
import { useSubmit } from '../../lib/useSubmit.js';

/** `fields`: [{ name, label, check, ...input }]. `check(value, values)` returns a problem or null. */
export function AccountForm({ fields, submitLabel, onSubmit }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(({ name, initial = '' }) => [name, initial])));
  const [errors, setErrors] = useState({});
  const { submit, busy, problem } = useSubmit(onSubmit);

  function handleSubmit(event) {
    event.preventDefault();
    const found = Object.fromEntries(fields.map(({ name, check }) => [name, check?.(values[name], values) ?? null]));
    setErrors(found);
    const firstBad = fields.find(({ name }) => found[name]);
    if (firstBad) event.currentTarget.elements[firstBad.name].focus();
    else submit(values);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      {problem && <Message tone="warn" live title="That didn't work">{problem}</Message>}
      {fields.map(({ check, initial, name, ...field }) => (
        <Field key={name} name={name} {...field} error={errors[name]} value={values[name]} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
      ))}
      <div><Button type="submit" busy={busy}>{submitLabel}</Button></div>
    </form>
  );
}

export function AccountPage({ title, children }) {
  return (
    <div className="mx-auto grid w-full max-w-md gap-5">
      <h1 className="text-4xl font-extrabold">{title}</h1>
      <Card>{children}</Card>
    </div>
  );
}
