import type { Type } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

/** A mail class: `@Injectable()`, implements `Mailable<TData>`. */
export type MailClass<TData = any> = Type<Mailable<TData>>;

/** The data a mail class renders: the first parameter of its render(). */
export type MailDataOf<M extends MailClass> = Parameters<InstanceType<M>['render']>[0];

const mailsByName = new Map<string, MailClass>();
const names = new WeakMap<MailClass, string>();

/**
 * Registers a mail class under a stable name, so it can be sent through the mail
 * queue: the job stores the name, and the worker finds the class by it. Never
 * rename a registered mail while jobs with the old name may still be queued.
 *
 * ```ts
 * @QueuedMail('activation')
 * @Injectable()
 * export class ActivationMail implements Mailable<ActivationMailData> { ... }
 * ```
 */
export function QueuedMail(name: string): ClassDecorator {
  return (target) => {
    const mail = target as unknown as MailClass;
    const registered = mailsByName.get(name);
    if (registered && registered !== mail) {
      throw new Error(`Mail name "${name}" is already used by ${registered.name}`);
    }
    mailsByName.set(name, mail);
    names.set(mail, name);
  };
}

/** The mail class registered under `name`, if any. */
export function findMailClass(name: string): MailClass | undefined {
  return mailsByName.get(name);
}

/** The name `mail` was registered under with @QueuedMail(). */
export function mailNameOf(mail: MailClass): string {
  const name = names.get(mail);
  if (!name) {
    throw new Error(`${mail.name} is not registered with @QueuedMail()`);
  }
  return name;
}
