import type { MessagesIn } from "../catalogs/catalogs.types.ts";
import type { Value } from "../formatting/formatting.types.ts";

/** ICU permits spaces around an argument name and its format. */
type Space = " " | "\t" | "\n" | "\r";

/** Surrounding whitespace does not belong to the argument name. */
type Trim<S extends string> = S extends `${Space}${infer Rest}`
	? Trim<Rest>
	: S extends `${infer Rest}${Space}`
		? Trim<Rest>
		: S;

/** Skip whole stretches of ordinary text, regardless of their length. */
type Before<
	S extends string,
	Mark extends string,
> = S extends `${infer Prefix}${Mark}${string}` ? Prefix : S;

/** Keep only the suffix beginning with the next significant character. */
type Next<
	S extends string,
	Tag,
> = S extends `${Before<Before<Before<Before<S, "{">, "}">, "'">, [Tag] extends [never] ? never : "<">}${infer Rest}`
	? Rest
	: "";

/** A number or plural needs a numeric input. Dates also accept milliseconds. */
type Input<Kind extends string> = Kind extends
	| "number"
	| "plural"
	| "selectordinal"
	? number | bigint
	: Kind extends "date" | "time"
		? Date | number
		: Value;

/** Skip literal ICU text up to the first unpaired apostrophe. */
type Quoted<Text extends string> =
	Text extends `${infer _Literal}'${infer Rest}`
		? Rest extends `'${infer More}`
			? Quoted<More>
			: Rest
		: "";

/** Each case has its own inputs. Only keys required by every case remain required. */
type Branch<
	Text extends string,
	Tag,
	Args,
	All = unknown,
	Common extends PropertyKey = PropertyKey,
> =
	Trim<Text> extends `}${infer After}`
		? Scan<After, Tag, Args & Partial<All> & Pick<All, Common & keyof All>>
		: Text extends `${string}{${infer Body}`
			? Scan<Body, Tag> extends [infer Inputs, infer Rest extends string]
				? Branch<Rest, Tag, Args, All & Inputs, Common & keyof Inputs>
				: never
			: [Args, ""];

/** For a choice the first closing brace belongs to a branch. Put it back before walking the cases. */
type Argument<
	Head extends string,
	Rest extends string,
	Tag,
	Args,
> = Head extends `${infer Name},${infer Format}`
	? Format extends `${infer Kind},${infer Cases}`
		? Trim<Kind> extends "plural" | "selectordinal" | "select"
			? Branch<
					`${Cases}}${Rest}`,
					Tag,
					Args & Record<Trim<Name>, Input<Trim<Kind>>>
				>
			: Scan<Rest, Tag, Args & Record<Trim<Name>, Input<Trim<Kind>>>>
		: Scan<Rest, Tag, Args & Record<Trim<Name>, Input<Trim<Format>>>>
	: Scan<Rest, Tag, Args & Record<Trim<Head>, Value>>;

/** A tag is a renderer only in rich mode. Skip literal less-than signs and closing tags. */
type Markup<
	Text extends string,
	Tag,
	Args,
> = Text extends `${infer First}${string}`
	? Lowercase<First> extends Uppercase<First>
		? Scan<Text, Tag, Args>
		: Text extends `${infer Name}>${infer Tail}`
			? Scan<
					Tail,
					Tag,
					Args & Record<Trim<Name extends `${infer Self}/` ? Self : Name>, Tag>
				>
			: [Args, ""]
	: [Args, ""];

/** The next special character can start a tag only when rich values are enabled. */
type RichMark<Tag> = [Tag] extends [never] ? never : "<" | ">";

/** Ignore quoted syntax and skip ordinary text between expressions. */
type ReadText<Text extends string, Tag, Args> = Text extends `''${infer More}`
	? Scan<More, Tag, Args>
	: Text extends `'${"{" | "}" | RichMark<Tag>}${infer QuotedText}`
		? Scan<Quoted<QuotedText>, Tag, Args>
		: Text extends `<${infer Content}`
			? [Tag] extends [never]
				? Scan<Content, Tag, Args>
				: Markup<Content, Tag, Args>
			: Text extends `${infer _First}${infer Tail}`
				? Scan<Next<Tail, Tag>, Tag, Args>
				: [Args, ""];

/** Return the inputs and the remaining text at the end of this case or message. */
type Scan<Text extends string, Tag, Args = unknown> = string extends Text
	? [unknown, ""]
	: Text extends ""
		? [Args, ""]
		: Text extends `{${infer Head}}${infer Rest}`
			? Argument<Head, Rest, Tag, Args>
			: Text extends `}${infer After}`
				? [Args, After]
				: ReadText<Text, Tag, Args>;

/** Skip the literal prefix once. Messages with the same ICU suffix share the compiler's scan. */
type MessageInputs<
	Text extends string,
	Tag,
> = Text extends `${string}${"'" | RichMark<Tag>}${string}`
	? Scan<Text, Tag>[0]
	: Text extends `${string}{${infer Tail}`
		? Scan<`{${Tail}`, Tag>[0]
		: unknown;

/** A message without known inputs keeps the optional values bag. */
type ValuesFor<Args, Bag> = unknown extends Args
	? [values?: Bag]
	: [values: Bag & Args];

/** Avoid parsing the entire catalog after narrowing a dynamic string with t.has. */
type IsUnion<Key, All = Key> = Key extends unknown
	? [All] extends [Key]
		? false
		: true
	: never;

/** Resolve one key on demand. Unknown keys and widened strings stay flexible. */
export type ArgumentsFor<
	Source,
	Key extends string,
	Bag,
	Tag = never,
> = unknown extends Source
	? [values?: Bag]
	: true extends IsUnion<Key>
		? [values?: Bag]
		: MessagesIn<Source, Key> extends infer Text
			? [Text] extends [never]
				? [values?: Bag]
				: [Text] extends [string]
					? ValuesFor<MessageInputs<Text & string, Tag>, Bag>
					: [values?: Bag]
			: never;
