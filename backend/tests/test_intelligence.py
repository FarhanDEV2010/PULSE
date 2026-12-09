from test_api import launch


def test_comparison_optimizer_and_exports(client,configured,mock_generation):
    exp=launch(client,configured)
    response=client.post("/api/v1/comparisons",json={"experiment_id":exp["id"],"model_ids":exp["model_ids"]})
    assert response.status_code==200,response.text
    comparison=response.json()
    assert len(comparison["comparisons"])==2
    assert comparison["comparisons"][0]["diff"]["identical"] is True
    optimized=client.post(f"/api/v1/optimizer?experiment_id={exp['id']}",json={"category":"persian_comprehension","min_quality":85,"priorities":{"cost":1}})
    assert optimized.status_code==200,optimized.text
    assert len(optimized.json()["recommendations"])==2
    model_id=configured["models"][0]["id"]
    exported=client.get(f"/api/v1/models/{model_id}/export?format=csv")
    assert exported.status_code==200 and "latency_ms" in exported.text and "شیراز" in exported.text
    pdf=client.get(f"/api/v1/experiments/{exp['id']}/report.pdf")
    assert pdf.status_code==200 and pdf.content.startswith(b"%PDF")


def test_arena_hides_identities_until_voted(client,configured,mock_generation):
    exp=launch(client,configured,repetitions=1)
    response=client.post("/api/v1/arena/sessions",json={"experiment_id":exp["id"],"run_id_a":exp["runs"][0]["id"],"run_id_b":exp["runs"][1]["id"]})
    assert response.status_code==200,response.text
    arena=response.json()
    assert "model_identifier" not in response.text and "model_name" not in response.text and "reveal" not in arena
    assert arena["A"]["response"]=="شیراز"
    voted=client.post(f"/api/v1/arena/sessions/{arena['id']}/vote",json={"choice":"a","confidence":4})
    assert voted.status_code==200 and "reveal" in voted.json()
    assert client.post(f"/api/v1/arena/sessions/{arena['id']}/vote",json={"choice":"b","confidence":2}).status_code==409
    stats=client.get(f"/api/v1/arena/experiments/{exp['id']}/statistics").json()
    assert stats["votes"]["a"]==1


def test_no_fabricated_regressions(client):
    response=client.get("/api/v1/regressions").json()
    assert response["alerts"]==[] and response["comparisons"]==[]
