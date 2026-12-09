import { is, parse } from "valibot";
import {
    inputUsesPlaceholder,
    isDataViewSource,
    isInputNoteFromFolder,
    isInputSelectFixed,
    isInputSlider,
    isSelectFromNotes,
} from "./formDefinition";
import {
    InputBasicSchema,
    MultiselectSchema,
    getMultiselectNoteFolders,
    multiselectNotes,
} from "./input/InputDefinitionSchema";

describe("isDataViewSource", () => {
    it("should return true for valid inputDataviewSource objects", () => {
        expect(isDataViewSource({ type: "dataview", query: "some query" })).toBe(true);
    });

    it("should return false for invalid inputDataviewSource objects", () => {
        expect(isDataViewSource({ type: "dataview" })).toBe(false);
        expect(isDataViewSource({ type: "dataview", query: 123 })).toBe(false);
        expect(isDataViewSource({ type: "select", query: "some query" })).toBe(false);
    });
});

describe("isInputNoteFromFolder", () => {
    it("should return true for valid inputNoteFromFolder objects", () => {
        expect(isInputNoteFromFolder({ type: "note", folder: "some folder" })).toBe(true);
    });

    it("should return false for invalid inputNoteFromFolder objects", () => {
        expect(isInputNoteFromFolder({ type: "note" })).toBe(false);
        expect(isInputNoteFromFolder({ type: "note", folder: 123 })).toBe(false);
        expect(isInputNoteFromFolder({ type: "select", folder: "some folder" })).toBe(false);
    });
});

describe("isInputSelectFixed", () => {
    it("should return true for valid inputSelectFixed objects", () => {
        expect(
            isInputSelectFixed({
                type: "select",
                source: "fixed",
                options: [{ value: "1", label: "Option 1" }],
            }),
        ).toBe(true);
    });

    it("should return false for invalid inputSelectFixed objects", () => {
        expect(isInputSelectFixed({ type: "select", source: "fixed" })).toBe(false);
        expect(
            isInputSelectFixed({
                type: "select",
                source: "fixed",
                options: [{ value: "1", label: 123 }],
            }),
        ).toBe(false);
        expect(
            isInputSelectFixed({
                type: "select",
                source: "notes",
                options: [{ value: "1", label: "Option 1" }],
            }),
        ).toBe(false);
    });
});

describe("isInputSlider", () => {
    it("should return true for valid inputSlider objects", () => {
        expect(isInputSlider({ type: "slider", min: 0, max: 10 })).toBe(true);
    });

    it("should accept an optional numeric step", () => {
        expect(isInputSlider({ type: "slider", min: 0, max: 10, step: 0.5 })).toBe(true);
        expect(isInputSlider({ type: "slider", min: 0, max: 100, step: 5 })).toBe(true);
    });

    it("should return false for invalid inputSlider objects", () => {
        expect(isInputSlider({ type: "slider" })).toBe(false);
        expect(isInputSlider({ type: "slider", min: "0", max: 10 })).toBe(false);
        expect(isInputSlider({ type: "select", min: 0, max: 10 })).toBe(false);
        expect(isInputSlider({ type: "slider", min: 0, max: 10, step: "0.5" })).toBe(false);
        expect(isInputSlider({ type: "slider", min: 0, max: 10, step: -1 })).toBe(false);
        expect(isInputSlider({ type: "slider", min: 0, max: 10, step: 0 })).toBe(false);
    });

    // Regression tests from the adversarial review on PR #470.
    describe("slider step: regressions from PR #470 review", () => {
        it("should reject step: 0 — HTML silently falls back to 1, so it is a misleading no-op", () => {
            expect(isInputSlider({ type: "slider", min: 0, max: 10, step: 0 })).toBe(false);
        });

        it("should reject step: null — clearing the Step input must normalize to omitting the key, not persist null", () => {
            // Two definitions that behave the same (untouched Step vs cleared Step)
            // must have the same persisted shape. The schema rejects null; the
            // builder UI is expected to write undefined on an empty input.
            expect(isInputSlider({ type: "slider", min: 0, max: 10, step: null })).toBe(false);
        });
    });
});

describe("isSelectFromNotes", () => {
    it("should return true for valid selectFromNotes objects", () => {
        expect(
            isSelectFromNotes({
                type: "select",
                source: "notes",
                folder: "some folder",
            }),
        ).toBe(true);
    });

    it("should return false for invalid selectFromNotes objects", () => {
        expect(isSelectFromNotes({ type: "select", source: "notes" })).toBe(false);
        expect(isSelectFromNotes({ type: "select", source: "notes", folder: 123 })).toBe(false);
        expect(isSelectFromNotes({ type: "note", folder: "some folder" })).toBe(false);
    });
});
describe("MultiSelectFixedSchema", () => {
    it("should validate a valid multiselect fixed schema", () => {
        const validSchema = {
            type: "multiselect",
            source: "fixed",
            multi_select_options: ["Option 1", "Option 2", "Option 3"],
        };
        expect(parse(MultiselectSchema, validSchema)).toEqual({
            allowUnknownValues: false,
            ...validSchema,
        });
    });

    it("should not validate an invalid multiselect fixed schema with missing properties", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "fixed",
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });

    it("should not validate an invalid multiselect fixed schema with incorrect properties", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "fixed",
            multi_select_options: ["Option 1", 2, "Option 3"],
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });
});

describe("MultiSelectNotesSchema", () => {
    it("should validate a valid multiselect notes schema", () => {
        const validSchema = {
            type: "multiselect",
            source: "notes",
            folder: "some folder",
        };
        expect(parse(MultiselectSchema, validSchema)).toEqual(validSchema);
    });

    it("should not validate an invalid multiselect notes schema with missing properties", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "notes",
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });

    it("should not validate an invalid multiselect notes schema with incorrect properties", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "notes",
            folder: 123,
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });

    it("should validate a multiselect notes schema with additional folders", () => {
        const validSchema = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: ["People", "Projects"],
        };
        expect(parse(MultiselectSchema, validSchema)).toEqual(validSchema);
    });

    it("should validate a multiselect notes schema with empty folders array", () => {
        const validSchema = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: [],
        };
        expect(parse(MultiselectSchema, validSchema)).toEqual(validSchema);
    });

    it("should not validate a multiselect notes schema with non-string folders", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: [123],
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });

    it("should not validate a multiselect notes schema with empty string in folders", () => {
        const invalidSchema = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: ["People", ""],
        };
        expect(() => parse(MultiselectSchema, invalidSchema)).toThrow();
    });
});

describe("getMultiselectNoteFolders", () => {
    it("should return only primary folder when no additional folders", () => {
        const input: multiselectNotes = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
        };
        expect(getMultiselectNoteFolders(input)).toEqual(["Books"]);
    });

    it("should return primary folder followed by additional folders", () => {
        const input: multiselectNotes = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: ["People", "Projects"],
        };
        expect(getMultiselectNoteFolders(input)).toEqual(["Books", "People", "Projects"]);
    });

    it("should return only primary folder when folders is empty array", () => {
        const input: multiselectNotes = {
            type: "multiselect",
            source: "notes",
            folder: "Books",
            folders: [],
        };
        expect(getMultiselectNoteFolders(input)).toEqual(["Books"]);
    });
});

describe("inputUsesPlaceholder", () => {
    it("should return true for free-text entry input types", () => {
        expect(inputUsesPlaceholder("text")).toBe(true);
        expect(inputUsesPlaceholder("textarea")).toBe(true);
        expect(inputUsesPlaceholder("number")).toBe(true);
        expect(inputUsesPlaceholder("email")).toBe(true);
        expect(inputUsesPlaceholder("tel")).toBe(true);
    });

    it("should return false for input types that ignore a placeholder", () => {
        expect(inputUsesPlaceholder("date")).toBe(false);
        expect(inputUsesPlaceholder("time")).toBe(false);
        expect(inputUsesPlaceholder("datetime")).toBe(false);
        expect(inputUsesPlaceholder("toggle")).toBe(false);
        expect(inputUsesPlaceholder("select")).toBe(false);
        expect(inputUsesPlaceholder("multiselect")).toBe(false);
        expect(inputUsesPlaceholder("slider")).toBe(false);
    });
});

describe("InputBasicSchema placeholder", () => {
    it("should accept an input with a placeholder", () => {
        const input = { type: "text", hidden: false, placeholder: "e.g. My note" };
        expect(is(InputBasicSchema, input)).toBe(true);
        expect(parse(InputBasicSchema, input).placeholder).toBe("e.g. My note");
    });

    it("should accept an input without a placeholder", () => {
        const input = { type: "text", hidden: false };
        expect(is(InputBasicSchema, input)).toBe(true);
        expect(parse(InputBasicSchema, input).placeholder).toBeUndefined();
    });

    it("should reject a non-string placeholder", () => {
        const input = { type: "text", hidden: false, placeholder: 123 };
        expect(is(InputBasicSchema, input)).toBe(false);
    });
});
