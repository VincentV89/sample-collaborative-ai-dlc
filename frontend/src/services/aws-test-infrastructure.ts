export interface AwsTestInfrastructure {
  projectId: string;
  roleArn: string;
  cleanupRoleArn: string;
  region: string;
}
