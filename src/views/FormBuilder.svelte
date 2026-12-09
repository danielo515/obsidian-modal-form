<script lang="ts">
    import { input } from "@core";
    import { A, absurd, pipe } from "@std";
    import { App, setIcon } from "obsidian";
    import {
        InputTypeReadable,
        inputUsesPlaceholder,
        isValidFormDefinition,
        validateFields,
        type EditableFormDefinition,
        type FormDefinition,
    } from "src/core/formDefinition";
    import { isBasicInputType } from "src/core/input";
    import { ParsedTemplate, parsedTemplateToString } from "src/core/template/templateParser";
    import { log_error } from "src/utils/Log";
    import { ModalFormError } from "src/utils/ModalFormError";
    import FieldMeta from "./components/FormBuilder/FieldMeta.svelte";
    import FormRow from "./components/FormRow.svelte";
    import InputBuilderDataview from "./components/inputBuilderDataview.svelte";
    import InputBuilderDocumentBlock from "./components/InputBuilderDocumentBlock.svelte";
    import InputBuilderFile from "./components/InputBuilderFile.svelte";
    import InputFolder from "./components/InputBuilderFolder.svelte";
    import InputBuilderImage from "./components/InputBuilderImage.svelte";
    import InputBuilderSelect from "./components/InputBuilderSelect.svelte";
    import Tabs from "./components/Tabs.svelte";
    import TemplateEditor from "./components/TemplateEditor.svelte";
    import Toggle from "./components/Toggle.svelte";

    export let definition: EditableFormDefinition = {
        title: "",
        name: "",
        version: "1",
        fields: [],
    };
    export let onChange: () => void;
    export let onSubmit: (formDefinition: FormDefinition) => void;
    export let onCancel: () => void;
    export let onPreview: (formDefinition: FormDefinition) => void;
    export let app: App;
    let currentTab: "form" | "template" = "form";

    $: isValid = isValidFormDefinition(definition);
    $: errors = validateFields(definition.fields);
    $: activeFieldIndex = 0;
    $: fieldNames = pipe(
        definition.fields,
        A.map((f) => f.name),
    );

    function scrollWhenActive(element: HTMLElement, isActive: boolean) {
        function update(isActive: boolean) {
            if (isActive) {
                setTimeout(() => {
                    element.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                    });
                }, 100);
            }
        }
        update(isActive);
        return {
            update,
        };
    }

    function findFreeName(fieldIndex: number): string {
        const field = definition.fields[fieldIndex];
        if (!field) {
            log_error(
                new ModalFormError(
                    "Unexpected error, no field at that index",
                    fieldIndex + " leads to undefined",
                ),
            );
            return Date.now() + "";
        }
        let name = field.name;
        const allNames = definition.fields.map((f) => f.name);
        let i = 1;
        while (allNames.includes(name)) {
            name = `${field.name}_${i}`;
            i++;
        }
        return name;
    }

    function duplicateField(fieldIndex: number) {
        const field = definition.fields[fieldIndex];
        if (!field) {
            log_error(
                new ModalFormError(
                    "Unexpected error, no field at that index",
                    fieldIndex + " leads to undefined",
                ),
            );
            return;
        }
        const newField = {
            ...field,
            input: structuredClone(field.input),
            name: findFreeName(fieldIndex),
        };
        definition.fields.splice(fieldIndex + 1, 0, newField);
        definition.fields = definition.fields;
        onChange();
        activeFieldIndex = fieldIndex + 1;
    }

    function moveField(from: number, direction: "up" | "down") {
        const to = direction === "up" ? from - 1 : from + 1;
        if (to < 0 || to >= definition.fields.length) return;
        const tmp = definition.fields[from];
        const target = definition.fields[to];
        if (!target || !tmp) return;
        definition.fields[from] = target;
        definition.fields[to] = tmp;
        definition.fields = definition.fields;
        onChange();
        activeFieldIndex = to;
    }

    const handleSubmit = () => {
        if (!isValidFormDefinition(definition)) return;
        onSubmit(definition);
    };
    function saveTemplate(
        parsedTemplate: ParsedTemplate,
        commandOptions: { createInsertCommand: boolean; createNoteCommand: boolean },
    ) {
        onSubmit({
            ...definition,
            template: {
                parsedTemplate,
                createInsertCommand: commandOptions.createInsertCommand,
                createNoteCommand: commandOptions.createNoteCommand,
            },
        });
    }
    const handlePreview = () => {
        if (!isValidFormDefinition(definition)) return;
        onPreview(definition);
    };
    $: availableFieldsForCondition = definition.fields.filter(
        (f) => input.availableConditionsForInput(f.input).length > 0,
    );
</script>

<div class=" wrapper modal-form">
    <Tabs bind:activeTab={currentTab} tabs={["form", "template"]} />
    <div class="body">
        {#if currentTab === "template"}
            <div class="template">
                <TemplateEditor
                    formName={definition.name}
                    {fieldNames}
                    {saveTemplate}
                    templateString={definition.template
                        ? parsedTemplateToString(definition.template.parsedTemplate)
                        : ""}
                    initialCommandOptions={{
                        createInsertCommand: definition.template?.createInsertCommand ?? false,
                        createNoteCommand: definition.template?.createNoteCommand ?? false,
                    }}
                />
            </div>
        {:else}
            <form on:submit|preventDefault={handleSubmit}>
                <fieldset class="flex column gap2 header">
                    <label for="name">Form unique name</label>
                    <span class="hint"
                        >This name will identify this form uniquely, and will be the value you need
                        to provide when calling the method openForm</span
                    >
                    <input type="text" placeholder="Name" id="name" bind:value={definition.name} />
                    <label for="title">Form title</label>
                    <span class="hint"
                        >This is the title that will be shown in the modal when the form is visible</span
                    >
                    <input
                        type="text"
                        placeholder="Title"
                        id="title"
                        bind:value={definition.title}
                    />
                    <label for="customClassname">Custom class Name</label><span class="hint"
                        >In case you want to add a class name to the modal form to customize it</span
                    ><input
                        type="text"
                        id="customClassname"
                        bind:value={definition.customClassname}
                    />

                    {#if errors.length > 0}
                        <div class="errors-container">
                            <h3 style="margin: 0;">
                                <span class="error">Form is invalid</span>, check the following:
                            </h3>
                            <ul style="margin: 0;">
                                {#each errors as error}
                                    <li>
                                        {error.message}
                                        {#if error.path}
                                            at {error.path}
                                        {/if}
                                        <button
                                            type="button"
                                            on:click={() => {
                                                activeFieldIndex = error.index;
                                            }}>Go to problem</button
                                        >
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    {/if}
                </fieldset>

                <fieldset class="flex column gap2 fields">
                    <h3>Fields</h3>
                    {#each definition.fields as field, index}
                        {@const desc_id = `desc_${index}`}
                        {@const delete_id = `delete_${index}`}
                        <div
                            class="flex column md-row gap2"
                            use:scrollWhenActive={index === activeFieldIndex}
                        >
                            <div class="flex column gap1">
                                <label for={`name_${index}`}>Name</label>
                                <input
                                    type="text"
                                    placeholder="Name"
                                    bind:value={field.name}
                                    id={`name_${index}`}
                                />
                            </div>
                            <div class="flex column gap1">
                                <label for={`label_${index}`}>Label</label>
                                <input
                                    type="text"
                                    placeholder={field.name}
                                    bind:value={field.label}
                                    id={`label_${index}`}
                                />
                            </div>

                            {#if isBasicInputType(field.input)}
                                <FormRow
                                    label="Hidden field"
                                    tooltip="This field will not be shown. It is a common way to pass data to the form that is not meant to be seen."
                                    id={`hidden_${index}`}
                                >
                                    <Toggle bind:checked={field.input.hidden} tabindex={index} />
                                </FormRow>
                            {/if}

                            <div class="flex column gap1">
                                <label
                                    for={delete_id}
                                    style:visibility={"hidden"}
                                    style:overflow={"hidden"}
                                    style:white-space={"nowrap"}>delete {index}</label
                                >
                            </div>
                        </div>

                        <div class="flex column md-row gap2">
                            <div class="flex column gap1">
                                <label for={desc_id}>Description</label>
                                <input
                                    type="text"
                                    placeholder="Description"
                                    bind:value={field.description}
                                    id={desc_id}
                                />
                            </div>
                            <div class="flex column gap1">
                                <label for={`type_${index}`}>Type</label>
                                <select bind:value={field.input.type} id={`type_${index}`}>
                                    {#each Object.entries(InputTypeReadable) as type}
                                        <option value={type[0]}>{type[1]}</option>
                                    {/each}
                                </select>
                            </div>
                            {#if inputUsesPlaceholder(field.input.type)}
                                {@const placeholder_id = `placeholder_${index}`}
                                <div class="flex column gap1">
                                    <label for={placeholder_id}>Placeholder</label>
                                    <input
                                        type="text"
                                        placeholder="Shown when the field is empty"
                                        bind:value={field.input.placeholder}
                                        id={placeholder_id}
                                    />
                                </div>
                            {/if}
                        </div>
                        <div class="flex gap1">
                            {#if field.input.type === "select"}
                                <InputBuilderSelect
                                    {index}
                                    bind:source={field.input.source}
                                    bind:options={field.input.options}
                                    bind:folder={field.input.folder}
                                    notifyChange={onChange}
                                    is_multi={false}
                                    allowUnknownValues={false}
                                    {app}
                                />
                            {:else if field.input.type === "multiselect"}
                                <InputBuilderSelect
                                    {index}
                                    bind:source={field.input.source}
                                    bind:options={field.input.multi_select_options}
                                    bind:folder={field.input.folder}
                                    bind:folders={field.input.folders}
                                    bind:query={field.input.query}
                                    bind:allowUnknownValues={field.input.allowUnknownValues}
                                    notifyChange={onChange}
                                    is_multi={true}
                                    {app}
                                />
                            {:else if field.input.type === "slider"}
                                {@const min_id = `min_${index}`}
                                {@const max_id = `max_${index}`}
                                {@const step_id = `step_${index}`}
                                <div class="flex column gap1">
                                    <label for={min_id}>Min</label>
                                    <input
                                        type="number"
                                        bind:value={field.input.min}
                                        placeholder="0"
                                        id={min_id}
                                    />
                                </div>
                                <div class="flex column gap1">
                                    <label for={max_id}>Max</label>
                                    <input
                                        type="number"
                                        bind:value={field.input.max}
                                        placeholder="10"
                                        id={max_id}
                                    />
                                </div>
                                <div class="flex column gap1">
                                    <label for={step_id}>Step</label>
                                    <input
                                        type="number"
                                        value={field.input.step ?? ""}
                                        placeholder="1"
                                        step="any"
                                        min="0"
                                        id={step_id}
                                        on:input={(e) => {
                                            const raw = e.currentTarget.value;
                                            if (field.input.type !== "slider") return;
                                            if (raw === "") {
                                                delete field.input.step;
                                            } else {
                                                field.input.step = Number(raw);
                                            }
                                        }}
                                    />
                                </div>
                            {:else if field.input.type === "note"}
                                <InputFolder
                                    {index}
                                    {app}
                                    bind:folder={field.input.folder}
                                    notifyChange={onChange}
                                />
                            {:else if field.input.type === "folder"}
                                <InputFolder
                                    {index}
                                    {app}
                                    bind:folder={field.input.parentFolder}
                                    notifyChange={onChange}
                                />
                            {:else if field.input.type === "dataview"}
                                <InputBuilderDataview
                                    {index}
                                    bind:value={field.input.query}
                                    {app}
                                />
                            {:else if field.input.type === "document_block" || field.input.type === "markdown_block"}
                                <InputBuilderDocumentBlock
                                    {index}
                                    bind:body={field.input.body}
                                    flavour={field.input.type === "document_block"
                                        ? "html"
                                        : "markdown"}
                                />
                            {:else if field.input.type === "image"}
                                <InputBuilderImage
                                    {index}
                                    bind:saveLocation={field.input.saveLocation}
                                    bind:filenameTemplate={field.input.filenameTemplate}
                                    notifyChange={onChange}
                                    {app}
                                />
                            {:else if field.input.type === "file"}
                                <InputBuilderFile
                                    {index}
                                    bind:folder={field.input.folder}
                                    bind:allowedExtensions={field.input.allowedExtensions}
                                    notifyChange={onChange}
                                    {app}
                                />
                            {:else if field.input.type === "number" || field.input.type === "email" || field.input.type === "tel" || field.input.type === "date" || field.input.type === "time" || field.input.type === "datetime" || field.input.type === "toggle" || field.input.type === "textarea" || field.input.type === "text" || field.input.type === "tag"}
                                <!-- * empty  -->
                            {:else}
                                {absurd(field.input.type)}
                            {/if}
                        </div>

                        {#if ["text", "email", "tel", "number", "note", "tag", "dataview", "multiselect", "file"].includes(field.input.type)}
                            <FormRow label="Required" id={`required_${index}`}>
                                <Toggle bind:checked={field.isRequired} tabindex={index} />
                            </FormRow>
                        {/if}
                        <FieldMeta {field} {availableFieldsForCondition} {index} />
                        <div class="flex gap1">
                            <button
                                type="button"
                                disabled={index === 0}
                                use:setIcon={"arrow-up"}
                                on:click={() => moveField(index, "up")}
                            />
                            <button
                                type="button"
                                disabled={index === definition.fields.length - 1}
                                use:setIcon={"arrow-down"}
                                on:click={() => moveField(index, "down")}
                            />
                            <button type="button" on:click={() => duplicateField(index)}
                                >Duplicate</button
                            >
                            <button
                                use:setIcon={"trash"}
                                type="button"
                                id={delete_id}
                                on:click={() => {
                                    definition.fields = definition.fields.filter(
                                        (_, i) => i !== index,
                                    );
                                }}
                            />
                        </div>
                        <hr />
                    {:else}
                        No fields yet
                    {/each}
                </fieldset>

                <div class="flex row gap2 sticky-buttons">
                    <button
                        type="button"
                        on:click={() => {
                            definition.fields = [
                                ...definition.fields,
                                {
                                    name: "",
                                    label: "",
                                    description: "",
                                    input: {
                                        type: "text",
                                        allowUnknownValues: false,
                                        hidden: false,
                                    },
                                },
                            ];
                            // onChange();
                            activeFieldIndex = definition.fields.length - 1;
                        }}>Add more fields</button
                    >
                    <button type="button" on:click={handlePreview} disabled={!isValid}
                        >Preview</button
                    >
                    <button class="mod-cta" type="submit" disabled={!isValid}>Save and close</button
                    >
                    <button type="button" class="mod-warning" on:click={onCancel}>Cancel</button>
                </div>
            </form>
        {/if}
    </div>
</div>

<style>
    .wrapper,
    .body {
        flex: 1;
        display: flex;
        flex-direction: column;
    }
    .wrapper {
        max-height: 100%;
        min-height: 100%;
        height: 100%;
        overflow: hidden;
    }
    :global(.is-mobile .body),
    .body {
        padding-top: 0.5rem;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        flex: 1;
    }
    .header {
        box-shadow: var(--shadow-bottom) var(--divider-color);
        padding: 1rem;
    }
    /* on bigger screens make the headers stick */
    form {
        display: flex;
        flex-direction: column;
        flex: 1;
    }
    .template {
        padding: 1rem;
    }
    .fields {
        overflow-y: auto;
        padding: 1rem;
    }
    .flex {
        display: flex;
    }
    .column {
        flex-direction: column;
    }
    .gap1 {
        gap: 0.5rem;
    }
    .gap2 {
        gap: 1rem;
    }
    fieldset {
        border: none;
        padding: 0;
    }
    .hint {
        color: var(--color-base-70);
    }
    .error {
        color: var(--text-error);
        font-weight: bold;
    }
    button:disabled {
        opacity: 0.5;
        cursor: forbidden;
    }

    .sticky-buttons {
        position: sticky;
        bottom: 0;
        background: var(--background-primary);
        padding: 1rem;
        margin: 0;
        box-shadow: var(--shadow-top) var(--divider-color);
        z-index: 10;
        border-radius: 0;
    }
    @media (min-width: 58rem) {
        .md-row {
            flex-direction: row;
        }
    }
</style>
