"""Prepare the two fitted scikit-learn pipelines for a Scout DB deployment."""

from .development import DevelopmentModel, RELEASE_MODEL, model_signature, read_pipelines, write_pipelines
from .teamfit import load_players, load_teams


def main():
    signature = model_signature()
    if read_pipelines(RELEASE_MODEL, signature) is not None:
        print("Packaged Team Fit model is current.")
        return
    print("Training Team Fit for deployment...", flush=True)
    model = DevelopmentModel(load_players(), load_teams())
    write_pipelines(RELEASE_MODEL, signature, model)
    print(f"Saved fitted pipelines to {RELEASE_MODEL.name}.")


if __name__ == "__main__":
    main()
