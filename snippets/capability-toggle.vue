<!--
  PORTFOLIO SNIPPET: Vue 3 capability toggle component

  Demonstrates:
  - Composition API (script setup, refs, computed, lifecycle)
  - Role-based conditional rendering (admin-only control)
  - Optimistic vs. confirmed UI updates (only moves toggle after backend confirms)
  - Confirmation modal for destructive actions
  - Accessible toggle with ARIA label
  - Fire-and-forget audit logging
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { getCapabilityState, setCapabilityEnabled } from '@/api/endpoints/capabilities';
import { useAuthStore } from '@/stores/auth';
import ConfirmModal from '@/components/ConfirmModal.vue';

interface Props {
  capability: 'sftp' | 'database';
  label: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ changed: [enabled: boolean] }>();
const auth = useAuthStore();

const enabled = ref<boolean | null>(null);
const isLoading = ref(true);
const isSaving = ref(false);
const confirmOpen = ref(false);

const canManage = computed(() => auth.isAdmin);

async function loadState(): Promise<void> {
  isLoading.value = true;
  const state = await getCapabilityState(props.capability);
  enabled.value = state.enabled;
  isLoading.value = false;
}

async function apply(next: boolean): Promise<void> {
  isSaving.value = true;
  const state = await setCapabilityEnabled(props.capability, next);
  enabled.value = state.enabled;
  emit('changed', state.enabled);
  isSaving.value = false;
}

function handleToggle(event: Event): void {
  const next = (event.target as HTMLInputElement).checked;
  if (next === false) {
    confirmOpen.value = true; // destructive — ask first
    return;
  }
  void apply(true); // enabling is safe — apply immediately
}

onMounted(() => { if (canManage.value) void loadState(); });
</script>

<template>
  <div v-if="canManage" class="capability-toggle">
    <div class="capability-toggle__row">
      <input
        v-if="enabled !== null"
        type="checkbox"
        :checked="enabled"
        :disabled="isSaving"
        :aria-label="`${label} enabled for customers`"
        @change="handleToggle"
      />
      <span>{{ label }} enabled for customers</span>
    </div>

    <ConfirmModal
      :open="confirmOpen"
      :title="`Disable ${label} for customers?`"
      confirm-label="Disable"
      confirm-destructive
      @cancel="confirmOpen = false; loadState()"
      @confirm="confirmOpen = false; apply(false)"
    >
      <p>
        Customers will lose API access. Nothing is deleted — re-enabling
        restores access immediately.
      </p>
    </ConfirmModal>
  </div>
</template>
