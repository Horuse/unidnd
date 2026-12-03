<script lang="ts">
	import { useDnd } from '../../src/lib'

	const state = useDnd()
</script>

<output data-testid="status">{state.status.current ?? 'idle'}</output>
<output data-testid="size">{state.size.current ? state.size.current.width : 'none'}</output>
