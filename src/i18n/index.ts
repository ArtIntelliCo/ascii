import de from './de.json';
import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import it from './it.json';
import pt from './pt.json';
import ru from './ru.json';
import uk from './uk.json';
import type { Locale } from './locales';

export * from './locales';
/** Украинский словарь задаёт форму: остальные обязаны ей соответствовать. */
export type Dictionary = typeof uk;
const dictionaries: Record<Locale, Dictionary> = { uk, ru, en, de, fr, es, pt, it };
export const t = (locale: Locale): Dictionary => dictionaries[locale];
