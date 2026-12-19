# 08 log

- Class, interface, type, enum and component contracts extend the chunk-07 extractor; shared parameter and signature code moved to `contract-parts.ts`, type and component rules to `extract-type-contracts.ts`.
- Component contracts replace the function or variable contract of the same name (the entity rule decides what is a component). A default-exported component is the contract `default` of kind component.
- Component props: first parameter's annotation (inline object type, or an interface or object type alias in the same file), else destructured names (`name?: unspecified` with a default), else the pseudo-prop `(props)`. Props typed by intersections, imported types or `forwardRef<…>` type arguments become the pseudo-prop.
- A prop that is a method signature counts as a prop of that name; its line is the method form.
- Heads: `class Name<T> extends A implements B` (`abstract class` for abstract ones), `interface Name<T> extends X`, `type Name<T>` for object type aliases. A non-object alias's form is its type text.
- Class members: `private` and `#private` are left out; getters and setters are the members `get x` and `set x` and sort by property name; `constructor(…)` and setters are written without a return type.
- Class and interface breaking: a class method breaks by the function rules with the prefix `member <name>: `; a changed method signature in an interface is `member <name> type changed`.
- Interface declaration merging is not merged (the later declaration wins), as for classes; enum members are names only.
- Generic components with `forwardRef<Ref, Props>` type arguments are not read.
