import { FormControl, FormGroup, Validators } from '@angular/forms'
import type { AbstractControl } from '@angular/forms'
import type { TreeNode } from 'primeng/api'
import type { CategoryTreeNode } from '../../../domain/category'
import type { SuccessCriterion } from '../../../domain/success-criterion'

export interface BaseFormControls {
  name: FormControl<string>
  difficulty: FormControl<number | null>
  categoryIds: FormControl<TreeNode[]>
  bpm: FormControl<number | null>
  successCriteria: FormControl<SuccessCriterion>
  url: FormControl<string | null>
  instructions: FormControl<string | null>
  manualPriority: FormControl<string | null>
  favorite: FormControl<boolean>
  temporaryBlockUntil: FormControl<Date | null>
  physicalIntensity: FormControl<number>
  isWarmup: FormControl<boolean>
  instructionsGateRecommended: FormControl<boolean>
  metronomePresetId: FormControl<string | null>
}

export function atLeastOneValidator() {
  return (control: AbstractControl) => {
    const val = control.value as TreeNode[]
    return val && val.length > 0 ? null : { required: true }
  }
}

export function createBaseExerciseFormControls(): BaseFormControls {
  return {
    name: new FormControl('', { validators: [Validators.required], nonNullable: true }),
    difficulty: new FormControl<number | null>(null, [Validators.required]),
    categoryIds: new FormControl<TreeNode[]>([], {
      validators: [atLeastOneValidator()],
      nonNullable: true,
    }),
    bpm: new FormControl<number | null>(null),
    successCriteria: new FormControl<SuccessCriterion>(
      { version: 1, type: 'free', content: null },
      { nonNullable: true },
    ),
    url: new FormControl<string | null>(null),
    instructions: new FormControl<string | null>(null),
    manualPriority: new FormControl<string | null>(null),
    favorite: new FormControl(false, { nonNullable: true }),
    temporaryBlockUntil: new FormControl<Date | null>(null),
    physicalIntensity: new FormControl(3, { nonNullable: true }),
    isWarmup: new FormControl(false, { nonNullable: true }),
    instructionsGateRecommended: new FormControl(false, { nonNullable: true }),
    metronomePresetId: new FormControl<string | null>(null),
  }
}

export function extractBaseExercisePayload(form: FormGroup) {
  const categoryIds = ((form.get('categoryIds')?.value ?? []) as TreeNode[])
    .map((n) => n['key'] as string)
    .filter(Boolean)
  const tempBlock = form.get('temporaryBlockUntil')?.value as Date | null
  return {
    name: ((form.get('name')?.value as string) ?? '').trim(),
    successCriteria: form.get('successCriteria')?.value as SuccessCriterion,
    difficulty: form.get('difficulty')?.value as number,
    bpm: (form.get('bpm')?.value as number | null) ?? null,
    instructions: (form.get('instructions')?.value as string | null) ?? null,
    manualPriority: ((form.get('manualPriority')?.value as string | null) ?? null) as never,
    favorite: (form.get('favorite')?.value as boolean) ?? false,
    temporaryBlockUntil: tempBlock ? tempBlock.toISOString() : null,
    physicalIntensity: (form.get('physicalIntensity')?.value as number) ?? 3,
    isWarmup: (form.get('isWarmup')?.value as boolean) ?? false,
    instructionsGateRecommended:
      (form.get('instructionsGateRecommended')?.value as boolean) ?? false,
    metronomePresetId: (form.get('metronomePresetId')?.value as string | null) ?? null,
    url: (form.get('url')?.value as string | null) ?? null,
    categoryIds,
  }
}

export function toTreeNodes(cats: CategoryTreeNode[]): TreeNode[] {
  return cats.map((cat) => ({
    key: cat.id,
    label: cat.name,
    data: cat,
    children: toTreeNodes(cat.children),
  }))
}

export function findNodesByIds(nodes: TreeNode[], ids: Set<string>): TreeNode[] {
  const result: TreeNode[] = []
  for (const node of nodes) {
    if (node['key'] && ids.has(node['key'] as string)) result.push(node)
    if (node.children?.length) result.push(...findNodesByIds(node.children, ids))
  }
  return result
}
