# Development roadmap

Keep the stock sound, mono articulation and live controls as reference
points. Make experiments optional, reversible on the host and easy to
compare with the baseline. Each milestone ends in reviewable evidence.

| Stage | Experiment | Review criterion |
| --- | --- | --- |
| 1 · Host baseline | Preserve both research files, replay by digest, prototype deterministic sequencing | Synthetic checks and four-lane demo run without hardware or vendor files. [A collaborator reports an exact real-image replay](analysis.md#externally-reported-reproduction). |
| 2 · Ducking | Run the [stock audio protocol](audio-diagnostics.md) on the reported pattern and controlled variants | Publish settings and repeat ranges, identify confounds and decide which hypotheses survive. Preserve examples of desirable dynamics. |
| 3 · Architecture | Independently check the [container and candidate subsystems](architecture.md) using lawfully held local inputs and documented evidence | Record provenance, version, competing explanations and confidence for each inference. Keep unresolved offsets and semantics labeled. |
| 4 · Evolving sequences | Compare probability and cycle gates with gradual rotation, bounded mutations, seed recall and instant return to the original groove | Test reproducible replay, restart and fill transitions, unchanged timing of unaffected lanes and a simple live control scheme. |
| 5 · Optional two-voice bass | Model overlapping notes, note-off ownership, stealing, accent, glide, retrigger and summed headroom on the host | Default mono and legato still match reference behavior. Check held notes, rapid repeats, loudness and timbre. Measure CPU and memory needs and identify unknown hardware budgets. |
| 6 · Four-voice feasibility | Proceed only if two voices meet musical and resource targets | Demonstrate headroom for four voices plus drums and effects under worst-case load, or retain two. Host timing alone cannot prove device feasibility. |

The [browser lab](groovebox.md) now provides host experiments for
stages 2 and 4–6. Its kick-to-bass ducking and allocation modes are
independent designs. Validating its output supplies no measurement
of the instrument's behavior or available resources.

## Deployment boundary

No deployable firmware generation while image integrity checks, update
requirements and a reliable recovery procedure remain unverified.
Document independent evidence for each prerequisite and seek a separate
human decision before any change of scope. This project phase permits
no flashing, physical modifications or distribution of proprietary
firmware. A matching SHA-256 and passing host tests clear none of those
requirements.
