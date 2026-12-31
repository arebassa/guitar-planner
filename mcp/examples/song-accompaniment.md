# Song accompaniment through MCP: real calls

Recorded from `src/__tests__/progression.live.test.ts` over STDIO against a disposable API (synthetic data). Answers are summarised; ids are those of that run.

Order: discover → create patterns → create the exercise → variations → check → template → schedule → (play in the web) → results.

## 1. `list_categories`

```json
{}
```

Answer (summary):

```json
"17 categories"
```

## 2. `get_exercise_type_schema`

```json
{ "type": "chord_progression" }
```

Answer (summary):

```json
{
  "alternativeExample": {
    "version": 2,
    "harmony": "chords",
    "chords": [
      { "chordId": "<id of a chord>", "beats": 4 },
      { "chordId": "<id of a chord>", "fingeringId": "<id of a chord_fingering>", "beats": 2 }
    ],
    "strummingPatternRef": "<id of a strumming_pattern>"
  }
}
```

## 3. `list_library_items`

```json
{ "kind": "chord", "query": "G", "limit": 1 }
```

Answer (summary):

```json
{ "items": [{ "id": "g", "name": "G" }] }
```

## 4. `list_library_items`

```json
{ "kind": "chord", "query": "D", "limit": 1 }
```

Answer (summary):

```json
{ "items": [{ "id": "d", "name": "D" }] }
```

## 5. `list_library_items`

```json
{ "kind": "chord", "query": "Em", "limit": 1 }
```

Answer (summary):

```json
{ "items": [{ "id": "em", "name": "Em" }] }
```

## 6. `list_library_items`

```json
{ "kind": "chord", "query": "C", "limit": 1 }
```

Answer (summary):

```json
{ "items": [{ "id": "c", "name": "C" }] }
```

## 7. `list_library_items`

```json
{ "kind": "chord_fingering", "chordId": "d", "limit": 1 }
```

Answer (summary):

```json
{ "items": [{ "id": "086604d9-8fb5-4c3b-9776-b992c8447cfe", "label": "Forma C (2º traste)" }] }
```

## 8. `list_library_items`

```json
{ "kind": "chord_progression" }
```

Answer (summary):

```json
{ "total": 2 }
```

## 9. `list_strumming_patterns`

```json
{}
```

Answer (summary):

```json
"11 patterns"
```

## 10. `create_strumming_pattern`

```json
{
  "name": "Level 1 one stroke per change 1798712648578",
  "timeSignature": "4/4",
  "subdivision": "eighth",
  "bars": 4,
  "pattern": [
    { "beat": 0, "stroke": "down" },
    { "beat": 8, "stroke": "down" },
    { "beat": 12, "stroke": "down" },
    { "beat": 16, "stroke": "down" },
    { "beat": 24, "stroke": "down" },
    { "beat": 28, "stroke": "down" }
  ]
}
```

Answer (summary):

```json
{ "created": true, "id": "4174e728-a572-48aa-9f07-2130cb622865" }
```

## 11. `create_strumming_pattern`

```json
{
  "name": "Level 2 quarter downstrokes 1798712648578",
  "timeSignature": "4/4",
  "subdivision": "eighth",
  "bars": 1,
  "pattern": [
    { "beat": 0, "stroke": "down" },
    { "beat": 2, "stroke": "down" },
    { "beat": 4, "stroke": "down" },
    { "beat": 6, "stroke": "down" }
  ]
}
```

Answer (summary):

```json
{ "created": true, "id": "bd7132ae-65de-41df-ba11-c5301f2149af" }
```

## 12. `create_strumming_pattern`

```json
{
  "name": "Level 3 alternating eighths 1798712648578",
  "timeSignature": "4/4",
  "subdivision": "eighth",
  "bars": 1,
  "pattern": [
    { "beat": 0, "stroke": "down" },
    { "beat": 1, "stroke": "up" },
    { "beat": 2, "stroke": "down" },
    { "beat": 3, "stroke": "up" },
    { "beat": 4, "stroke": "down" },
    { "beat": 5, "stroke": "up" },
    { "beat": 6, "stroke": "down" },
    { "beat": 7, "stroke": "up" }
  ]
}
```

Answer (summary):

```json
{ "created": true, "id": "181ab0c4-8f44-4847-acca-ed2e169d839f" }
```

## 13. `create_exercise`

```json
{
  "name": "Song section 1798712648578",
  "type": "chord_progression",
  "difficulty": 2,
  "categoryIds": ["78570c9a-f711-41e6-9b85-f8a2979c1e47"],
  "bpm": 60,
  "payload": {
    "version": 2,
    "harmony": "chords",
    "chords": [
      { "chordId": "g", "beats": 4 },
      { "chordId": "d", "beats": 2, "fingeringId": "086604d9-8fb5-4c3b-9776-b992c8447cfe" },
      { "chordId": "em", "beats": 2 },
      { "chordId": "c", "beats": 4 },
      { "chordId": "g", "beats": 2 },
      { "chordId": "d", "beats": 2 }
    ],
    "strummingPatternRef": "4174e728-a572-48aa-9f07-2130cb622865"
  }
}
```

Answer (summary):

```json
{ "created": true, "id": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef" }
```

## 14. `create_exercise`

```json
{
  "name": "Song section 1798712648578",
  "type": "chord_progression",
  "difficulty": 2,
  "categoryIds": ["78570c9a-f711-41e6-9b85-f8a2979c1e47"],
  "bpm": 60,
  "payload": {
    "version": 2,
    "harmony": "chords",
    "chords": [
      { "chordId": "g", "beats": 4 },
      { "chordId": "d", "beats": 2, "fingeringId": "086604d9-8fb5-4c3b-9776-b992c8447cfe" },
      { "chordId": "em", "beats": 2 },
      { "chordId": "c", "beats": 4 },
      { "chordId": "g", "beats": 2 },
      { "chordId": "d", "beats": 2 }
    ],
    "strummingPatternRef": "4174e728-a572-48aa-9f07-2130cb622865"
  }
}
```

Answer (summary):

```json
{ "created": false, "id": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef" }
```

## 15. `create_exercise`

```json
{
  "name": "Song section 1798712648578",
  "type": "chord_progression",
  "difficulty": 2,
  "categoryIds": ["78570c9a-f711-41e6-9b85-f8a2979c1e47"],
  "bpm": 90,
  "payload": {
    "version": 2,
    "harmony": "chords",
    "chords": [
      { "chordId": "g", "beats": 4 },
      { "chordId": "d", "beats": 2, "fingeringId": "086604d9-8fb5-4c3b-9776-b992c8447cfe" },
      { "chordId": "em", "beats": 2 },
      { "chordId": "c", "beats": 4 },
      { "chordId": "g", "beats": 2 },
      { "chordId": "d", "beats": 2 }
    ],
    "strummingPatternRef": "4174e728-a572-48aa-9f07-2130cb622865"
  }
}
```

Answer (summary):

```json
{
  "code": "conflict",
  "message": "Nothing was created: \"Song section 1798712648578\" already exists (id 4b3b5e03-9f58-4b5f-b449-ee67cecc68ef) with a different bpm. Use another name, or keep the existing one if it is what you want."
}
```

## 16. `create_variation`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "name": "Level 2",
  "strummingPatternId": "bd7132ae-65de-41df-ba11-c5301f2149af"
}
```

Answer (summary):

```json
{ "created": true, "id": "e0d3de5e-9174-4b81-b9b7-213bbae3e090" }
```

## 17. `create_variation`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "name": "Level 3",
  "strummingPatternId": "181ab0c4-8f44-4847-acca-ed2e169d839f"
}
```

Answer (summary):

```json
{ "created": true, "id": "fd6bb64a-63a3-4978-843a-d86fdee580dd" }
```

## 18. `create_variation`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "name": "Level 3 at 80",
  "strummingPatternId": "181ab0c4-8f44-4847-acca-ed2e169d839f",
  "bpm": 80
}
```

Answer (summary):

```json
{ "created": true, "id": "7ec53aa4-c6fd-4dea-aa8c-61b7770cd48a" }
```

## 19. `get_exercise`

```json
{ "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef" }
```

Answer (summary):

```json
{ "chords": 6, "variations": ["Level 2", "Level 3", "Level 3 at 80"] }
```

## 20. `get_effective_config`

```json
{ "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef" }
```

Answer (summary):

```json
{
  "bpm": 60,
  "totalBeats": 16,
  "cycleSeconds": 16,
  "pattern": "Level 1 one stroke per change 1798712648578",
  "entries": ["G 4p @0s", "D 2p @4s", "Em 2p @6s", "C 4p @8s", "G 2p @12s", "D 2p @14s"]
}
```

## 21. `get_effective_config`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "variationId": "e0d3de5e-9174-4b81-b9b7-213bbae3e090"
}
```

Answer (summary):

```json
{
  "bpm": 60,
  "totalBeats": 16,
  "cycleSeconds": 16,
  "pattern": "Level 2 quarter downstrokes 1798712648578",
  "entries": ["G 4p @0s", "D 2p @4s", "Em 2p @6s", "C 4p @8s", "G 2p @12s", "D 2p @14s"]
}
```

## 22. `get_effective_config`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "variationId": "fd6bb64a-63a3-4978-843a-d86fdee580dd"
}
```

Answer (summary):

```json
{
  "bpm": 60,
  "totalBeats": 16,
  "cycleSeconds": 16,
  "pattern": "Level 3 alternating eighths 1798712648578",
  "entries": ["G 4p @0s", "D 2p @4s", "Em 2p @6s", "C 4p @8s", "G 2p @12s", "D 2p @14s"]
}
```

## 23. `get_effective_config`

```json
{
  "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
  "variationId": "7ec53aa4-c6fd-4dea-aa8c-61b7770cd48a"
}
```

Answer (summary):

```json
{
  "bpm": 80,
  "totalBeats": 16,
  "cycleSeconds": 12,
  "pattern": "Level 3 alternating eighths 1798712648578",
  "entries": ["G 4p @0s", "D 2p @3s", "Em 2p @4.5s", "C 4p @6s", "G 2p @9s", "D 2p @10.5s"]
}
```

## 24. `create_practice_template`

```json
{
  "name": "Song template 1798712648578",
  "blocks": [
    {
      "exerciseId": "4b3b5e03-9f58-4b5f-b449-ee67cecc68ef",
      "variationId": "7ec53aa4-c6fd-4dea-aa8c-61b7770cd48a",
      "durationSeconds": 60
    }
  ]
}
```

Answer (summary):

```json
{ "created": true, "id": "e062415b-21c8-42e3-ab1d-bd1de9791e80" }
```

## 25. `schedule_practice`

```json
{ "templateId": "e062415b-21c8-42e3-ab1d-bd1de9791e80", "date": "2031-05-01" }
```

Answer (summary):

```json
{ "created": true, "id": "cc5ac071-50e4-47e9-a106-f4c59436262f" }
```

## 26. `get_practice_results`

```json
{ "practiceId": "cc5ac071-50e4-47e9-a106-f4c59436262f" }
```

Answer (summary):

```json
{
  "state": "completed",
  "exercises": [{ "state": "performed", "targetBpm": 80, "achievedBpm": 80, "rating": 4 }]
}
```
