from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.operators.bash import BashOperator
from airflow.utils.dates import days_ago
from datetime import timedelta
import subprocess, os

default_args = {
    'owner'           : 'stock-mlops',
    'depends_on_past' : False,
    'start_date'      : days_ago(1),
    'email_on_failure': False,
    'retries'         : 2,
    'retry_delay'     : timedelta(minutes=5),
}

NB_DIR = os.environ.get('STOCK_NB_DIR', '/opt/airflow/notebooks')


def run_notebook(nb_name):
    """Execute a Jupyter notebook via nbconvert."""
    result = subprocess.run([
        'jupyter', 'nbconvert', '--to', 'notebook',
        '--execute', '--inplace', f'{NB_DIR}/{nb_name}'
    ], capture_output=True, text=True, timeout=3600)
    if result.returncode != 0:
        raise RuntimeError(f'Notebook {nb_name} failed:\n{result.stderr}')
    return f'{nb_name} executed successfully'


with DAG(
    dag_id            = 'stock_market_mlops_pipeline',
    default_args      = default_args,
    description       = 'Full stock MLOps: ingest → features → train → monitor → RAG rebuild',
    schedule_interval = '0 18 * * 1-5',   # weekdays at 6 PM after market close
    catchup           = False,
    tags              = ['stock', 'mlops', 'finance'],
) as dag:

    t1_ingest = PythonOperator(
        task_id         = 'data_ingestion',
        python_callable = run_notebook,
        op_args         = ['01_data_ingestion.ipynb'],
    )

    t2_features = PythonOperator(
        task_id         = 'feature_engineering',
        python_callable = run_notebook,
        op_args         = ['02_feature_engineering.ipynb'],
    )

    t3_train = PythonOperator(
        task_id         = 'ml_pipeline_training',
        python_callable = run_notebook,
        op_args         = ['04_ml_pipeline.ipynb'],
    )

    t4_monitor = PythonOperator(
        task_id         = 'mlops_monitoring',
        python_callable = run_notebook,
        op_args         = ['06_mlops_infrastructure.ipynb'],
    )

    t5_rebuild_rag = PythonOperator(
        task_id         = 'rebuild_rag_index',
        python_callable = run_notebook,
        op_args         = ['05_rag_chatbot.ipynb'],
    )

    t6_health = BashOperator(
        task_id      = 'health_check',
        bash_command = 'echo "✅ Pipeline complete at $(date)" && ls -la $STOCK_NB_DIR/models/ 2>/dev/null || echo "models dir not found"',
    )

    # Pipeline flow
    t1_ingest >> t2_features >> t3_train >> t4_monitor >> t5_rebuild_rag >> t6_health
